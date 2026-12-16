package collectors

import (
	"encoding/binary"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"slices"
	"strings"
	"time"
	"unicode/utf8"
)

var sensitive = regexp.MustCompile("(?i)password|passwd|bearer|authorization|cookie|secret|token|api[-_ ]?key|private key|://[^/ ]+@|[A-Za-z0-9_+/=-]{40,}")
var idPattern = regexp.MustCompile("^[0-9a-f]{12,64}$")

func decode(data []byte, tty bool) string {
	if tty {
		return string(data)
	}
	var lines strings.Builder
	for len(data) >= 8 {
		size := int(binary.BigEndian.Uint32(data[4:8]))
		if size < 0 || size > len(data)-8 {
			break
		}
		lines.Write(data[8 : 8+size])
		data = data[8+size:]
	}
	return lines.String()
}

func clean(name, raw string) []string {
	var lines []string
	for _, s := range strings.Split(raw, "\n") {
		s = strings.TrimSpace(s)
		if s == "" {
			continue
		}
		if sensitive.MatchString(s) || len(s) > 360 || !utf8.ValidString(s) || strings.ContainsRune(s, 0) {
			s = "[redacted]"
		}
		lines = append(lines, name+" "+s)
	}
	return lines
}

// Proxy must be a local, GET-only filtered Docker API. No socket mount is needed.
func Docker(proxy, allowed string) ([]map[string]any, []string, error) {
	base, err := url.Parse(proxy)
	if err != nil || base.Scheme != "http" || base.Hostname() != "127.0.0.1" || base.User != nil || base.RawQuery != "" {
		return nil, nil, errors.New("use a local Docker read proxy at http://127.0.0.1:port")
	}
	client := http.Client{Timeout: 3 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	get := func(path string) ([]byte, error) {
		res, err := client.Get(strings.TrimRight(proxy, "/") + path)
		if err != nil {
			return nil, err
		}
		defer res.Body.Close()
		if res.StatusCode != 200 {
			return nil, errors.New("Docker proxy request failed")
		}
		return io.ReadAll(io.LimitReader(res.Body, 2<<20))
	}
	data, err := get("/containers/json?all=1")
	if err != nil {
		return nil, nil, err
	}
	var list []struct {
		ID, State, Image string
		Names            []string
	}
	if err = json.Unmarshal(data, &list); err != nil {
		return nil, nil, err
	}
	out := []map[string]any{}
	logs := []string{}
	for _, c := range list {
		if len(out) >= 200 {
			break
		}
		if len(c.Names) == 0 || !idPattern.MatchString(c.ID) {
			continue
		}
		name := strings.TrimPrefix(c.Names[0], "/")
		path := "/containers/" + c.ID
		info, err := get(path + "/json")
		if err != nil {
			return nil, nil, err
		}
		var inspect struct {
			RestartCount int
			Config       struct{ Tty bool }
		}
		if err = json.Unmarshal(info, &inspect); err != nil {
			return nil, nil, err
		}
		out = append(out, map[string]any{"name": name, "state": c.State, "restarts": inspect.RestartCount, "image": c.Image})
		if slices.Contains(strings.Split(allowed, ","), name) {
			if raw, e := get(path + "/logs?stdout=1&stderr=1&tail=6"); e == nil {
				logs = append(logs, clean(name, decode(raw, inspect.Config.Tty))...)
			}
		}
	}
	if len(logs) > 30 {
		logs = logs[len(logs)-30:]
	}
	return out, logs, nil
}
