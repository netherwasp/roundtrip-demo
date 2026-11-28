-module(authentication_handler).
-behaviour(cowboy_websocket).

-include_lib("kernel/include/logger.hrl").

-export([init/2, websocket_init/1, websocket_handle/2, websocket_info/2, terminate/3]).


init(Req, _State) ->
    {PeerIpTuple, _PeerPort} = cowboy_req:peer(Req),
    ClientIp = list_to_binary(inet:ntoa(PeerIpTuple)),
    {cowboy_websocket, Req, #{client_ip => ClientIp}}.


websocket_init(State) ->
    {ok, Key} = application:get_env(webserver, master_key),
    logger:info("Key ~p", [Key]),
    Init = jsx:encode(#{
                        <<"type">> => <<"init">>,
                        <<"payload">> => #{<<"ki">> => list_to_binary(Key)}
                       }),
    {reply, {text, Init}, State}.


websocket_handle({text, Text}, State) ->
    case jsx:is_json(Text) of
        true ->
            WsPid = self(),
            {Type, Msg} = check_text(Text),
            event(Type, Msg, State, WsPid);
        false ->
            {ok, State}
    end;

websocket_handle({binary, Data}, State) ->
    case gateway_command_processor:decrypt(Data) of
        {ok, Payload} ->
            %% Never log raw decrypted Payload here because it contains plaintext credentials
            websocket_handle({text, Payload}, State);
        {error, Reason} ->
            ClientIp = maps:get(client_ip, State, <<"unknown">>),
            WsPidBin = list_to_binary(pid_to_list(self())),
            ?LOG_WARNING(
              "audit: event=auth_decrypt status=failed client_ip=~s ws_pid=~s reason=~p",
              [ClientIp, WsPidBin, Reason],
              #{audit => true, event => <<"auth_decrypt">>, status => failed, client_ip => ClientIp, ws_pid => WsPidBin, reason => Reason}),
            {ok, State}
    end;

websocket_handle(_, State) ->
    {ok, State}.


websocket_info(Info, State) when is_binary(Info) ->
    Payload = gateway_command_processor:encrypt(Info),
    {reply, {binary, Payload}, State};

websocket_info(Info, State) ->
    ?LOG_WARNING("[ws] unhandled info: ~p", [Info]),
    {ok, State}.


terminate(_Reason, _Req, _State) ->
    ok.


%%%===================================================================
%%% Event Handling (Sanitized Audit + Pooled Publish)
%%%===================================================================
event(<<"auth_register">>, Msg, State, WsPid) ->
    logger:info("[auth_register]"),
    Email = maps:get(<<"email">>, Msg),
    Password = maps:get(<<"password">>, Msg),
    Profile = maps:without([<<"password">>], Msg),
    {<<_:48/bits, Salt1:48/bits, _/bitstring>>, <<_:48/bits, Salt2:48/bits, _/bitstring>>} = {crypto:strong_rand_bytes(32), crypto:strong_rand_bytes(32)},
    Pstored = compute_pass_stored(Email, Password, <<Salt1:48/bits, Salt2:48/bits>>),
    case ets:insert_new(auth_users, {Email, {{<<Salt1/binary, Salt2/binary>>, Pstored}, Profile}}) of
        true ->
            WsPid ! jsx:encode(#{<<"type">> => <<"user_register">>}),
            WsPid ! jsx:encode(#{<<"type">> => <<"event_message">>, <<"message">> => #{<<"severity">> => <<"success">>, <<"detail">> => <<"User Registered Successfully!">>}}),
            logger:info("[auth_register]: ~p registered", [Email]);
        false ->
            WsPid ! jsx:encode(#{<<"type">> => <<"invalid_credentials">>}),
            WsPid ! jsx:encode(#{<<"type">> => <<"event_message">>, <<"message">> => #{<<"severity">> => <<"error">>, <<"detail">> => <<"User Already Registered">>}}),
            logger:info("[auth_register]: invalid_credentials")
    end,
    {ok, State};

event(<<"auth_login">>, Msg, State, WsPid) ->
    logger:info("[auth_login]"),
    Email = maps:get(<<"email">>, Msg),
    Password = maps:get(<<"password">>, Msg),
    case ets:lookup(auth_users, Email) of
        [{Email, {{Salt, Pstored}, Profile}}] ->
            case compute_pass_stored(Email, Password, Salt) of
                Pstored ->
                    WsPid ! jsx:encode(#{<<"type">> => <<"user_login">>, <<"payload">> => #{<<"id_token">> => signer:jwt_sign(Profile#{<<"email_verified">> => true}), <<"refresh_token">> => ref_maker:make_id(erlang:system_time(millisecond))}}),
                    WsPid ! jsx:encode(#{<<"type">> => <<"user_profile">>, <<"payload">> => Profile}),
                    WsPid ! jsx:encode(#{<<"type">> => <<"event_message">>, <<"message">> => #{<<"severity">> => <<"success">>, <<"detail">> => <<"User Logged in Successfully!">>}}),
                    logger:info("[auth_login]: ~p logged in", [Email]);
                _ ->
                    WsPid ! jsx:encode(#{<<"type">> => <<"invalid_credentials">>}),
                    WsPid ! jsx:encode(#{<<"type">> => <<"event_message">>, <<"message">> => #{<<"severity">> => <<"error">>, <<"detail">> => <<"Incorrect Password">>}}),
                    logger:info("[auth_login]: invalid_credentials")
            end;
        _ ->
            WsPid ! jsx:encode(#{<<"type">> => <<"invalid_credentials">>}),
            WsPid ! jsx:encode(#{<<"type">> => <<"event_message">>, <<"message">> => #{<<"severity">> => <<"error">>, <<"detail">> => <<"User Not found">>}}),
            logger:info("[auth_login]: invalid_credentials")
    end,
    {ok, State}.


compute_pass_stored(Email, Password, Salt) when bit_size(Salt) =:= 96 ->
    <<ERaw:48/bits, _/bitstring>> = crypto:hash(sha256, Email),
    <<PRaw:48/bits, _/bitstring>> = crypto:hash(sha256, Password),
    <<Salt1:48/bits, Salt2:48/bits>> = Salt,
    Ehash = gateway_command_processor:nlm(Salt1, ERaw),
    Phash = gateway_command_processor:nlm(Salt2, PRaw),
    gateway_command_processor:nlm(<<Ehash:48>>, <<Phash:48>>).


check_text(Text) ->
    case jsx:decode(Text) of
        #{<<"type">> := Type, <<"message">> := Msg} ->
            {Type, Msg};
        #{<<"type">> := Type, <<"payload">> := Msg} ->
            {Type, Msg}
    end.
