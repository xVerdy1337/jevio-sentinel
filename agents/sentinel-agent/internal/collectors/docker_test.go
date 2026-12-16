package collectors

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestDocker(t *testing.T) {
	proxy := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != "GET" {
			t.Error(r.Method)
		}
		switch r.URL.Path {
		case "/containers/json":
			fmt.Fprint(w, `[{"Id":"abcdef123456","Names":["/api"],"State":"exited","Image":"api:1"}]`)
		case "/containers/abcdef123456/json":
			fmt.Fprint(w, `{"RestartCount":3,"Config":{"Tty":true}}`)
		case "/containers/abcdef123456/logs":
			fmt.Fprint(w, "token=discard\nERROR out of memory\n")
		default:
			t.Error(r.URL.Path)
		}
	}))
	defer proxy.Close()
	cs, logs, err := Docker(proxy.URL, "api")
	if err != nil || len(cs) != 1 || cs[0]["restarts"] != 3 || len(logs) != 2 || strings.Contains(logs[0], "discard") {
		t.Fatal(err, cs, logs)
	}
	_, logs, err = Docker(proxy.URL, "")
	if err != nil || len(logs) > 0 {
		t.Fatal("logs require explicit opt-in")
	}
	if decode([]byte{1, 0, 0, 0, 0, 0, 0, 2, 65, 66}, false) != "AB" {
		t.Fatal("frame decode")
	}
}
