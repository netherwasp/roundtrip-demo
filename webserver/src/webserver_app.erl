-module(webserver_app).
-behaviour(application).

-include_lib("kernel/include/logger.hrl").

-export([start/2, stop/1]).


start(_StartType, _StartArgs) ->
    Port = 46875,
    Dispatch = cowboy_router:compile([{'_', [{"/v1/dashboard", assignee_tracker_handler, []},
                                             {"/v1/auth", authentication_handler, []},
                                             {"/assets/[...]", compressed_static, {priv_dir, webserver, "app/browser/assets"}},
                                             {"/app/[...]", compressed_static, {priv_dir, webserver, "app/browser"}},
                                             {"/[...]", compressed_static, {priv_file, webserver, "app/browser/index.html"}}]}]),

    {ok, ListenerPid} = cowboy:start_clear(
                          http_listener,
                          [{port, Port}],
                          #{
                            env => #{dispatch => Dispatch},
                            middlewares => [cowboy_router, cowboy_handler],
                            stream_handlers => [cowboy_stream_h]
                            % metrics_callback => fun log_http_metrics/1
                           }),

    ?LOG_NOTICE(
      "webserver gateway started port=~p listener_pid=~p",
      [Port, ListenerPid],
      #{event => webserver_started, port => Port}),
    logger:info("WEBSERVER STARTED"),
    webserver_sup:start_link().


stop(_State) ->
    ?LOG_NOTICE(
      "webserver gateway stopping listener=http_listener",
      [],
      #{event => webserver_stopping}),
    ok = cowboy:stop_listener(http_listener).
