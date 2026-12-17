package validator

import (
	"errors"
	"reflect"
	"strings"
)

// errNULCharacter rejects text holding a NUL character, which Postgres can't
// store: without this check it fails the query and the client gets a 500.
var errNULCharacter = errors.New("text contains a NUL character")

// trimStrings trims surrounding whitespace from the string fields of the struct
// obj points to: plain and optional (*string) fields, and those of nested
// structs and slices, such as a list of items in a body. Fields tagged
// `trim:"-"` are left alone, for values where spaces are meaningful, like
// passwords. It returns errNULCharacter if any string, trimmed or not, holds a
// NUL character.
func trimStrings(obj any) error {
	v := reflect.ValueOf(obj)
	if v.Kind() != reflect.Pointer || v.Elem().Kind() != reflect.Struct {
		return nil
	}
	if trimValue(v.Elem(), true) {
		return errNULCharacter
	}
	return nil
}

// trimValue trims v's strings when trim is set and reports whether any of them
// holds a NUL character.
func trimValue(v reflect.Value, trim bool) (hasNUL bool) {
	switch v.Kind() {
	case reflect.String:
		if trim && v.CanSet() {
			v.SetString(strings.TrimSpace(v.String()))
		}
		return strings.ContainsRune(v.String(), 0)
	case reflect.Pointer:
		if !v.IsNil() {
			return trimValue(v.Elem(), trim)
		}
	case reflect.Struct:
		for i := 0; i < v.NumField(); i++ {
			fieldTrim := trim && v.Type().Field(i).Tag.Get("trim") != "-"
			if trimValue(v.Field(i), fieldTrim) {
				hasNUL = true
			}
		}
	case reflect.Slice:
		for i := 0; i < v.Len(); i++ {
			if trimValue(v.Index(i), trim) {
				hasNUL = true
			}
		}
	}
	return hasNUL
}
