-module(compressed_static).
-behaviour(cowboy_handler).
-include_lib("kernel/include/file.hrl").
-export([init/2]).


init(Req, {priv_file, PrivApp, PrivFile} = Opts) ->
    BaseFile = iolist_to_binary(filename:join(code:priv_dir(PrivApp), PrivFile)),
    serve(Req, Opts, BaseFile);

init(Req, {priv_dir, PrivApp, PrivPath} = Opts) ->
    PathInfo = cowboy_req:path_info(Req),
    RelPath = filename:join(PathInfo),
    BaseFile = iolist_to_binary(filename:join([code:priv_dir(PrivApp), PrivPath, RelPath])),
    serve(Req, Opts, BaseFile).


serve(Req, Opts, BaseFile) ->
    AcceptEncoding = cowboy_req:header(<<"accept-encoding">>, Req, <<>>),
    {FilePath, Encoding} = pick_variant(BaseFile, AcceptEncoding),
    case file:read_file_info(FilePath) of
        {ok, #file_info{type = regular, size = Size}} ->
            Headers0 = #{
                         <<"content-type">> => mime_type(BaseFile),
                         <<"cache-control">> => cache_control(BaseFile),
                         <<"vary">> => <<"accept-encoding">>
                        },
            Headers = case Encoding of
                          none -> Headers0;
                          Enc -> Headers0#{<<"content-encoding">> => Enc}
                      end,
            Req2 = cowboy_req:reply(200, Headers, {sendfile, 0, Size, FilePath}, Req),
            {ok, Req2, Opts};
        _ ->
            {ok, cowboy_req:reply(404, #{}, <<"Not found">>, Req), Opts}
    end.


cache_control(Path) ->
    case filename:extension(Path) of
        <<".html">> -> <<"no-cache">>;
        _ -> <<"public, max-age=31536000, immutable">>
    end.


pick_variant(BaseFile, AcceptEncoding) ->
    HasBr = binary:match(AcceptEncoding, <<"br">>) =/= nomatch,
    HasGzip = binary:match(AcceptEncoding, <<"gzip">>) =/= nomatch,
    BrFile = <<BaseFile/binary, ".br">>,
    GzFile = <<BaseFile/binary, ".gz">>,
    BrExists = HasBr andalso filelib:is_regular(BrFile),
    GzExists = HasGzip andalso filelib:is_regular(GzFile),
    case {BrExists, GzExists} of
        {true, _} ->
            {BrFile, <<"br">>};
        {_, true} ->
            {GzFile, <<"gzip">>};
        _ ->
            {BaseFile, none}
    end.


mime_type(Path) ->
    case filename:extension(Path) of
        <<".wasm">> -> <<"application/wasm">>;
        <<".js">> -> <<"application/javascript">>;
        <<".css">> -> <<"text/css">>;
        <<".html">> -> <<"text/html">>;
        _ -> <<"application/octet-stream">>
    end.
