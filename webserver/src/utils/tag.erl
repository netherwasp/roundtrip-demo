-module(tag).
-export([encode/1, decode/1]).


encode(0) -> <<"0">>;
encode(N) when N > 0 -> encode(N, <<>>).


encode(0, Acc) -> <<"#", Acc/binary>>;
encode(N, Acc) ->
    Chars = <<"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz">>,
    Digit = N rem 62,
    encode(N div 62, <<(binary:at(Chars, Digit)), Acc/binary>>).


decode(<<"#", Rest/binary>>) ->
    Chars = <<"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz">>,
    decode(Rest, Chars, 0);

decode(Bin) when is_binary(Bin) ->
    Chars = <<"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz">>,
    decode(Bin, Chars, 0).


decode(<<>>, _Chars, Acc) ->
    Acc;
decode(<<Char, Rest/binary>>, Chars, Acc) ->
    Digit = find_digit(Chars, Char, 0),
    decode(Rest, Chars, Acc * 62 + Digit).


find_digit(Chars, Char, Index) when Index < 62 ->
    case binary:at(Chars, Index) of
        Char -> Index;
        _ -> find_digit(Chars, Char, Index + 1)
    end.
