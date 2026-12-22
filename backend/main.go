package main

import (
	"log"
	"net/http"
	"time"
)

func main() {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/users", usersHandler(time.Now))

	server := &http.Server{
		// localhost only: the API has no login, so keep it off the network.
		Addr:              "localhost:8080",
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
	}

	log.Printf("listening on http://%s", server.Addr)
	log.Fatal(server.ListenAndServe())
}
