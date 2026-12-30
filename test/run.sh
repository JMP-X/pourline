#!/bin/sh
# Runs every test, three at a time (JOBS sets another number), or only the ones named: test/run.sh ui saver
# Needs: pip install -r test/requirements.txt, a Chromium for Playwright (CHROMIUM sets another one), and
#   apt install openjdk-21-jdk-headless libxerial-sqlite-jdbc-java libandroid-json-org-java libslf4j-java
cd "$(dirname "$0")/.." || exit 1

if [ "$1" = --one ]; then
    out=$(mktemp -d); trap 'rm -rf "$out"' EXIT
    case $2 in
        protocol) set -- "$2" sh -c "javac -nowarn -d $out src/app/pourline/DotProtocol.java test/ProtocolTest.java && java -cp $out ProtocolTest" ;;
        connect) set -- "$2" sh -c "javac -nowarn -d $out \$(find test/fake -name '*.java') src/app/pourline/DotProtocol.java src/app/pourline/DotScale.java && java -cp $out app.pourline.ConnectTest" ;;
        *) set -- "$2" python3 "test/$2.py" ;;
    esac
    name=$1; shift
    if "$@" >"$out/log" 2>&1; then echo "ok    $name"; exit 0; fi
    echo "FAIL  $name
$(tail -25 "$out/log")"
    exit 1
fi

# The longest ones first, so none of them is left over at the end.
[ $# -gt 0 ] || set -- modes ui saver extras zero store beans remote connect_ui connect protocol
printf '%s\n' "$@" | xargs -P "${JOBS:-3}" -I{} sh test/run.sh --one {} || { echo "Some tests failed."; exit 1; }
