package transport

import (
	"bytes"
	"encoding/json"

	"fmt"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"
)

type Identity struct {
	ID         string `json:"agent_id"`
	Credential string `json:"credential"`
	Server     string `json:"server"`
}

func ValidServer(s string) bool {
	u, e := url.Parse(s)
	return e == nil && u.Hostname() != "" && u.User == nil && u.RawQuery == "" && u.Fragment == "" && (u.Scheme == "https" || (u.Scheme == "http" && (u.Hostname() == "127.0.0.1" || u.Hostname() == "localhost" || u.Hostname() == "::1")))
}

var client = http.Client{Timeout: 8 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}

func (a Identity) Post(path string, data []byte, result any) error {
	req, err := http.NewRequest("POST", a.Server+"/api/v1/agents/"+path, bytes.NewReader(data))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	if a.Credential != "" {
		req.Header.Set("Authorization", "Bearer "+a.Credential)
	}
	res, err := client.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode/100 != 2 {
		return fmt.Errorf("API returned %d", res.StatusCode)
	}
	if result != nil {
		return json.NewDecoder(res.Body).Decode(result)
	}
	return nil
}

func Save(filename string, data []byte) error {
	if err := os.WriteFile(filename+".tmp", data, 0600); err != nil {
		return err
	}
	return os.Rename(filename+".tmp", filename)
}

func Flush(dir string, send func([]byte) error) error {
	files, err := os.ReadDir(dir)
	if err != nil {
		return err
	}
	if len(files) > 360 {
		for _, f := range files[:len(files)-360] {
			if strings.HasSuffix(f.Name(), ".json") {
				if err = os.Remove(filepath.Join(dir, f.Name())); err != nil {
					return err
				}
			}
		}
		files = files[len(files)-360:]
	}
	for _, f := range files {
		if !strings.HasSuffix(f.Name(), ".json") {
			continue
		}
		path := filepath.Join(dir, f.Name())
		data, err := os.ReadFile(path)
		if err != nil {
			return err
		}
		if err = send(data); err != nil {
			return err
		}
		if err = os.Remove(path); err != nil {
			return err
		}
	}
	return nil
}
