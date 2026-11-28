-module(signer).
-export([make_id/1, jwt_sign/1, verify_token/1]).
% HELPER FUNCTIONS
-define(RS256_PRIV_PEM, code:priv_dir(webserver) ++ "/jwks/rs256_private_key.pem").
-define(RS256_PUB_PEM,  code:priv_dir(webserver) ++ "/jwks/rs256_public_key.pem").
-define(KID,            ["1mlABGZKgYvV2U8HvQU01uAcN2Mj3hFVVWYBRrDZ0WY="]).
-define(ISSUER,         "webserver").


make_id(TimeCreation) ->
    <<RefA:12, RefB:62, _/bitstring>> = crypto:hash(sha3_256, term_to_binary({make_ref(), crypto:strong_rand_bytes(16)})),
    RawUUID = <<TimeCreation:48, 7:4, RefA:12, 2:2, RefB:62>>,
    Hex = string:lowercase(binary:encode_hex(RawUUID)),
    <<P1:8/binary, P2:4/binary, P3:4/binary, P4:4/binary, P5:12/binary>> = Hex,
    <<P1/binary, "-", P2/binary, "-", P3/binary, "-", P4/binary, "-", P5/binary>>.


jwt_sign(Claims) ->
    RS256_PRIV_KEY = jose_jwk:from_pem_file(?RS256_PRIV_PEM),
    JWS = #{<<"alg">> => <<"RS256">>, <<"typ">> => <<"JWT">>, <<"kid">> => list_to_binary(?KID)},
    Iat = erlang:system_time(millisecond),
    Exp = Iat + 900000,
    {_Sign, Token} = jose_jws:compact(jose_jwt:sign(RS256_PRIV_KEY,
                                                    JWS,
                                                    Claims#{
                                                      <<"iss">> => list_to_binary(?ISSUER),
                                                      <<"iat">> => Iat,
                                                      <<"exp">> => Exp,
                                                      <<"jti">> => make_id(Iat),
                                                      <<"aud">> => <<"fms_tracker_dashboard">>
                                                     })),
    Token.


% HELPER FUNCTIONS
verify_token(JWT) ->
    logger:info("Token Header: [~p]", [jose_jws:peek_protected(JWT)]),
    JWK = jose_jwk:from_map(pub_key_rs256()),
    {Verified, {_, Payload}, _JWS} = jose_jwt:verify(JWK, JWT),
    {Verified, Payload}.


pub_key_rs256() ->
    RS256_PUB_KEY = jose_jwk:from_pem_file(?RS256_PUB_PEM),
    {_, PubMap} = jose_jwk:to_public_map(RS256_PUB_KEY),
    PubMap#{
      <<"kid">> => list_to_binary(?KID),
      <<"use">> => <<"sig">>,
      <<"alg">> => <<"RS256">>
     }.
