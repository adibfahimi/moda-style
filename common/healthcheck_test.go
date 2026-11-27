package common

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestCheckHealth(t *testing.T) {
	tests := []struct {
		name       string
		statusCode int
		wantErr    bool
	}{
		{name: "healthy", statusCode: http.StatusOK, wantErr: false},
		{name: "unhealthy", statusCode: http.StatusServiceUnavailable, wantErr: true},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
				w.WriteHeader(tt.statusCode)
			}))
			t.Cleanup(server.Close)

			if err := CheckHealth(server.URL); (err != nil) != tt.wantErr {
				t.Fatalf("CheckHealth() error = %v, wantErr %v", err, tt.wantErr)
			}
		})
	}
}

func TestCheckHealthUnreachable(t *testing.T) {
	// Reserve and immediately close a port so nothing is listening on it.
	server := httptest.NewServer(http.NotFoundHandler())
	url := server.URL
	server.Close()

	if err := CheckHealth(url); err == nil {
		t.Fatal("CheckHealth() expected an error for an unreachable server")
	}
}
