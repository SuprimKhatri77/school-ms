package validator

import (
	"reflect"
	"strings"
)

// trimStrings trims surrounding whitespace from the string fields of the struct
// obj points to: plain and optional (*string) fields, and those of nested
// structs and slices, such as a list of items in a body. Fields tagged
// `trim:"-"` are left alone, for values where spaces are meaningful, like
// passwords.
func trimStrings(obj any) {
	v := reflect.ValueOf(obj)
	if v.Kind() != reflect.Pointer || v.Elem().Kind() != reflect.Struct {
		return
	}
	trimValue(v.Elem())
}

func trimValue(v reflect.Value) {
	switch v.Kind() {
	case reflect.String:
		if v.CanSet() {
			v.SetString(strings.TrimSpace(v.String()))
		}
	case reflect.Pointer:
		if !v.IsNil() {
			trimValue(v.Elem())
		}
	case reflect.Struct:
		for i := 0; i < v.NumField(); i++ {
			if v.Type().Field(i).Tag.Get("trim") != "-" {
				trimValue(v.Field(i))
			}
		}
	case reflect.Slice:
		for i := 0; i < v.Len(); i++ {
			trimValue(v.Index(i))
		}
	}
}
