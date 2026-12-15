# Production image for the droplet. dev.Dockerfile is the hot-reloading one
# Compose uses locally.
FROM golang:1.27.4-bookworm AS build

WORKDIR /src

COPY go.mod go.sum ./
RUN go mod download

COPY . .
# The migrate binary ships alongside the server so a deploy can apply the
# embedded migrations from the same image it is about to run. The basics
# loader and its list ship too, so a deployed server can load basics into its
# own database.
RUN CGO_ENABLED=0 go build -o /out/server ./cmd \
 && CGO_ENABLED=0 go build -o /out/migrate ./cmd/migrate \
 && CGO_ENABLED=0 go build -o /out/basics ./cmd/basics

# distroless/static carries CA certificates, which Supabase, S3, and Modal
# all need, and nothing else.
FROM gcr.io/distroless/static-debian12:nonroot

COPY --from=build /out/server /out/migrate /out/basics /
COPY --from=build /src/data/basics.json /data/basics.json

EXPOSE 8080

ENTRYPOINT ["/server"]
