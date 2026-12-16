package transport

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"testing"
)

func TestTLS(t *testing.T) {
	for _, s := range []string{"http://example.com", "file:///tmp", "http://localhost.example.org", "https://a:b@example.com"} {
		if ValidServer(s) {
			t.Fatal(s)
		}
	}
	if !ValidServer("https://example.com") || !ValidServer("http://127.0.0.1:8000") {
		t.Fatal("valid endpoint rejected")
	}
}
func TestSpool(t *testing.T) {
	dir := t.TempDir()
	for i := 0; i < 361; i++ {
		if err := Save(filepath.Join(dir, fmt.Sprintf("%03d.json", i)), []byte(fmt.Sprint(i))); err != nil {
			t.Fatal(err)
		}
	}
	if Flush(dir, func(data []byte) error { return errors.New("offline") }) == nil {
		t.Fatal("expected failure")
	}
	expected := 1
	err := Flush(dir, func(data []byte) error {
		if string(data) != fmt.Sprint(expected) {
			t.Fatal(expected)
		}
		expected++
		return nil
	})
	files, _ := os.ReadDir(dir)
	if err != nil || len(files) > 0 || expected != 361 {
		t.Fatal(err, expected, len(files))
	}
}
