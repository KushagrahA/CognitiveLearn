FROM alpine:3.23 AS compiler
RUN apk upgrade --no-cache && apk add --no-cache g++ musl-dev libstdc++-dev
WORKDIR /tmp
USER 65534:65534
ENTRYPOINT ["/bin/sh","-ec","g++ -std=c++17 -O1 -fmax-errors=3 -static -s -x c++ - -o /tmp/program && cat /tmp/program"]

FROM compiler AS build
USER root
RUN apk add --no-cache linux-headers
COPY launcher.c /launcher.c
RUN cc -O2 -static -Wall -Werror /launcher.c -o /launch
FROM scratch AS runtime
COPY --from=build /launch /launch
USER 65534:65534
ENTRYPOINT ["/launch"]
