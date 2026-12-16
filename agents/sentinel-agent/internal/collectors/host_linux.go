package collectors

import (
	"errors"
	"fmt"
	"os"
	"strings"
	"syscall"
	"time"
)

func cpu() (uint64, uint64, error) {
	raw, err := os.ReadFile("/proc/stat")
	if err != nil {
		return 0, 0, err
	}
	var u, n, s, i, w, h, soft, steal uint64
	_, err = fmt.Sscanf(string(raw), "cpu %d %d %d %d %d %d %d %d", &u, &n, &s, &i, &w, &h, &soft, &steal)
	return u + n + s + i + w + h + soft + steal, i + w, err
}

func Host() (map[string]any, error) {
	first, idle, err := cpu()
	if err != nil {
		return nil, err
	}
	time.Sleep(time.Second)
	end, idleEnd, err := cpu()
	if err != nil || end <= first || idleEnd < idle || idleEnd-idle > end-first {
		return nil, errors.New("invalid CPU counters")
	}
	mem, err := os.ReadFile("/proc/meminfo")
	if err != nil {
		return nil, err
	}
	var total, free uint64
	for _, line := range strings.Split(string(mem), "\n") {
		if strings.HasPrefix(line, "MemTotal:") {
			fmt.Sscanf(line, "MemTotal: %d", &total)
		}
		if strings.HasPrefix(line, "MemAvailable:") {
			fmt.Sscanf(line, "MemAvailable: %d", &free)
		}
	}
	if total == 0 || free == 0 {
		return nil, errors.New("missing memory counters")
	}
	var disk syscall.Statfs_t
	if err = syscall.Statfs("/", &disk); err != nil || disk.Blocks == 0 {
		return nil, errors.New("cannot read root filesystem")
	}
	net, err := os.ReadFile("/proc/net/dev")
	if err != nil {
		return nil, err
	}
	var rx, tx uint64
	for _, line := range strings.Split(string(net), "\n") {
		name, fields, ok := strings.Cut(line, ":")
		if !ok || strings.TrimSpace(name) == "lo" {
			continue
		}
		var r, t, d uint64
		if _, err = fmt.Sscan(fields, &r, &d, &d, &d, &d, &d, &d, &d, &t); err != nil {
			return nil, err
		}
		rx += r
		tx += t
	}
	used := func(total, free uint64) float64 { return 100 * float64(total-free) / float64(total) }
	return map[string]any{"cpu": used(end-first, idleEnd-idle), "ram": used(total, free), "disk": used(disk.Blocks, disk.Bfree), "rx_bytes": rx, "tx_bytes": tx}, nil
}
