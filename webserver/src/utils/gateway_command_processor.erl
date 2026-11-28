-module(gateway_command_processor).
-export([decrypt/1, encrypt/1, nlm/2]).
-define(F1,        16#35B088CCE173).
-define(MAX_INT47, 140737488355328).


nlm(<<X:48/big-unsigned-integer>>, <<Y:48/big-unsigned-integer>>) -> nlm(X, Y, ?F1 bxor 1, 47, 0);
nlm(X, Y) -> nlm(X, Y, ?F1 bxor 1, 47, 0).


nlm(X, Y, F1_xor, I, R) when I > 0 ->
    R_rotateleft = (R rem ?MAX_INT47) * 2 + (R div ?MAX_INT47),
    Y_rotateleft = (Y rem ?MAX_INT47) * 2 + (Y div ?MAX_INT47),
    R_rotateleft_xor = R_rotateleft bxor ((R_rotateleft band 1) * F1_xor),
    R_rotateleft_xor_y = R_rotateleft_xor bxor ((Y_rotateleft band 1) * X),
    nlm(X, Y_rotateleft, F1_xor, I - 1, R_rotateleft_xor_y);
nlm(_, _, _, 0, R_calculated_nlm) -> R_calculated_nlm.


-define(KEY, <<"UKxs86tBkI2ENEaJ0s9A6bqmqqgR0JHoHPxvgVjIyTQ=">>).


encrypt(Plain) when is_binary(Plain) ->
    Rands = [ crypto:strong_rand_bytes(6) || _ <- lists:seq(1, 6) ],
    Placement = random_placement(),
    {Nonce, PSKey, AAD} = derive(Rands, Placement),
    {Ciphertext, Tag} =
        crypto:crypto_one_time_aead(aes_256_gcm, PSKey, Nonce, Plain, AAD, 16, true),
    <<Placement:6/binary,
      (list_to_binary(Rands))/binary,
      Tag:16/binary,
      Ciphertext/binary>>.


%% random permutation of 1..6, one byte each (1-based indices into Rands)
random_placement() ->
    Shuffled = [ I || {_, I} <- lists:sort([ {rand:uniform(), I} || I <- lists:seq(1, 6) ]) ],
    list_to_binary(Shuffled).


decrypt(<<Placement:6/binary,
          R1:6/binary, R2:6/binary, R3:6/binary,
          R4:6/binary, R5:6/binary, R6:6/binary,
          Tag:16/binary, Ciphertext/binary>>) ->
    Rands = [R1, R2, R3, R4, R5, R6],
    {ok, Key} = application:get_env(webserver, master_key),
    %% AAD = RAND chunks in the order given by Placement (1-based)
    AAD = list_to_binary([ lists:nth(I, Rands) || I <- binary_to_list(Placement) ]),

    %% Nonce = <<NLM1:48, NLM2:48>>
    N1 = nlm(R1, R2),
    N2 = nlm(R3, R4),
    Nonce = <<N1:48/big-unsigned-integer, N2:48/big-unsigned-integer>>,

    %% PSKey = SHA3(Key) XOR SHA3(encode_unsigned(NLM3)), always 32 bytes
    N3Hash = crypto:hash(sha3_256, binary:encode_unsigned(nlm(R5, R6))),
    <<KH:256>> = crypto:hash(sha3_256, Key),
    <<NH:256>> = N3Hash,
    PSKey = <<(KH bxor NH):256>>,

    case crypto:crypto_one_time_aead(aes_256_gcm, PSKey, Nonce, Ciphertext, AAD, Tag, false) of
        error -> {error, auth_failed};
        Plain when is_binary(Plain) -> {ok, Plain}
    end;

decrypt(_) ->
    {error, bad_frame}.


derive([R1, R2, R3, R4, R5, R6] = Rands, Placement) ->
    {ok, Key} = application:get_env(webserver, master_key),

    %% AAD = RAND chunks in the order given by Placement (1-based)
    AAD = list_to_binary([ lists:nth(I, Rands) || I <- binary_to_list(Placement) ]),

    %% Nonce = <<NLM1:48, NLM2:48>>
    N1 = nlm(R1, R2),
    N2 = nlm(R3, R4),
    Nonce = <<N1:48/big-unsigned-integer, N2:48/big-unsigned-integer>>,

    %% PSKey = SHA3(Key) XOR SHA3(encode_unsigned(NLM3)), always 32 bytes
    N3Hash = crypto:hash(sha3_256, binary:encode_unsigned(nlm(R5, R6))),
    <<KH:256>> = crypto:hash(sha3_256, Key),
    <<NH:256>> = N3Hash,
    PSKey = <<(KH bxor NH):256>>,

    {Nonce, PSKey, AAD}.
