//go:build !linux

package collectors

import "errors"

func Host() (map[string]any, error) { return nil, errors.New("Linux is required") }
