package common

import (
	"fmt"
	"net/http"
	"os"
	"time"
)

// HealthcheckTimeout bounds how long a container healthcheck may wait for the
// local service to answer before it is considered unhealthy.
const HealthcheckTimeout = 2 * time.Second

// CheckHealth requests url and reports whether it answered 200 OK.
//
// The services are built into `scratch` images that contain no shell and no
// curl/wget, so Docker cannot probe them with the usual command-line tooling.
// Instead every service binary understands the --healthcheck flag and performs
// this request in-process (see HandleHealthcheckFlag).
func CheckHealth(url string) error {
	client := &http.Client{Timeout: HealthcheckTimeout}
	resp, err := client.Get(url)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("health endpoint returned %s", resp.Status)
	}
	return nil
}

// HandleHealthcheckFlag inspects the process arguments and, when invoked as
// `main --healthcheck`, probes the service's local health endpoint and exits
// with status 0 (healthy) or 1 (unhealthy). Otherwise it returns immediately so
// the service can start normally.
//
// Call it as the first statement of a service's main function, before any
// database connection is opened.
func HandleHealthcheckFlag(port int) {
	if len(os.Args) != 2 || os.Args[1] != "--healthcheck" {
		return
	}

	url := fmt.Sprintf("http://127.0.0.1:%d/health", port)
	if err := CheckHealth(url); err != nil {
		fmt.Fprintf(os.Stderr, "healthcheck failed: %v\n", err)
		os.Exit(1)
	}
	os.Exit(0)
}
