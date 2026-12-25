#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
for edition in Share Plus; do
  mkdir "$out/$edition"
  sources=("$edition/src/Ledger.java" "$edition/src/Payment.java")
  tests=(LedgerTest PaymentTest)
  if [[ $edition == Plus ]]; then
    sources+=(Plus/src/Purpose.java)
    tests+=(PurposeTest)
  fi
  java -m jdk.compiler/com.sun.tools.javac.Main -cp "$JSON_JAR" -d "$out/$edition" "${sources[@]}" "$edition"/*Test.java
  for test in "${tests[@]}"; do
    java -ea -cp "$out/$edition:$JSON_JAR" "com.penny.dailyexpenses.$test"
  done
done
