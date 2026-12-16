package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"time"

	"github.com/xVerdy1337/jevio-sentinel/agents/sentinel-agent/internal/collectors"
	"github.com/xVerdy1337/jevio-sentinel/agents/sentinel-agent/internal/transport"
)

func main() {
	if runtime.GOOS != "linux" {
		log.Fatal("Linux is required")
	}
	server := strings.TrimRight(os.Getenv("SENTINEL_URL"), "/")
	if !transport.ValidServer(server) {
		log.Fatal("SENTINEL_URL requires HTTPS or local HTTP")
	}
	root := os.Getenv("SENTINEL_STATE")
	if root == "" {
		home, err := os.UserHomeDir()
		if err != nil {
			log.Fatal(err)
		}
		root = filepath.Join(home, ".local/state/jevio-sentinel")
	}
	if err := os.MkdirAll(root, 0700); err != nil {
		log.Fatal(err)
	}
	file := filepath.Join(root, "identity.json")
	a := transport.Identity{Server: server}
	if raw, err := os.ReadFile(file); err == nil {
		if json.Unmarshal(raw, &a) != nil || a.Server != server || a.ID == "" || a.Credential == "" {
			log.Fatal("invalid identity or server mismatch")
		}
	} else if errors.Is(err, os.ErrNotExist) {
		host, err := os.Hostname()
		if err != nil {
			log.Fatal(err)
		}
		token := os.Getenv("ENROLLMENT_TOKEN")
		if token == "" {
			log.Fatal("set ENROLLMENT_TOKEN for initial registration")
		}
		body, _ := json.Marshal(map[string]string{"hostname": host, "platform": "linux", "architecture": runtime.GOARCH, "agent_version": "0.1.0", "enrollment_token": token})
		if err = a.Post("enroll", body, &a); err != nil {
			log.Fatal(err)
		}
		a.Server = server
		data, _ := json.Marshal(a)
		if err = transport.Save(file, data); err != nil {
			log.Fatal(err)
		}
		os.Unsetenv("ENROLLMENT_TOKEN")
	} else {
		log.Fatal(err)
	}
	spool := filepath.Join(root, "spool")
	if err := os.MkdirAll(spool, 0700); err != nil {
		log.Fatal(err)
	}
	log.Print("connected as ", a.ID)
	go func() {
		for range time.Tick(30 * time.Second) {
			if err := a.Post(a.ID+"/heartbeat", nil, nil); err != nil {
				log.Print(err)
			}
		}
	}()
	ticker := time.NewTicker(10 * time.Second)
	for {
		m, err := collectors.Host()
		if err != nil {
			log.Print(err)
			<-ticker.C
			continue
		}
		now := time.Now().UnixNano()
		batch := map[string]any{"metrics": m, "observed_at": float64(now) / 1e9}
		if proxy := os.Getenv("DOCKER_READ_PROXY"); proxy != "" {
			containers, logs, e := collectors.Docker(proxy, os.Getenv("LOG_CONTAINERS"))
			if e != nil {
				log.Print(e)
			} else {
				batch["containers"] = containers
				batch["logs"] = logs
			}
		}
		raw, err := json.Marshal(batch)
		if err != nil {
			log.Fatal(err)
		}
		if err = transport.Save(filepath.Join(spool, fmt.Sprintf("%019d.json", now)), raw); err != nil {
			log.Fatal(err)
		}
		if err = transport.Flush(spool, func(data []byte) error { return a.Post(a.ID+"/telemetry/batches", data, nil) }); err != nil {
			log.Print(err)
		}
		if os.Getenv("SENTINEL_ONCE") == "1" {
			if err != nil {
				os.Exit(1)
			}
			return
		}
		<-ticker.C
	}
}
