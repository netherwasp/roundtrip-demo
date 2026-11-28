-module(ref_maker).
-export([make_id/1]).


make_id(TimeCreation) ->
    <<RefA:12, RefB:62, _/bitstring>> =
        crypto:hash(sha3_256, term_to_binary({make_ref(), crypto:strong_rand_bytes(16)})),
    RawUUID = <<TimeCreation:48, 7:4, RefA:12, 2:2, RefB:62>>,
    Hex = string:lowercase(binary:encode_hex(RawUUID)),
    tag:encode(binary_to_integer(Hex, 16)).
