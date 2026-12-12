#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
version="$(awk '/^m_EditorVersion:/{print $2; exit}' "$root/ProjectSettings/ProjectVersion.txt" | tr -d '\r')"
unity="${UNITY_EDITOR:-/Applications/Unity/Hub/Editor/$version/Unity.app/Contents/MacOS/Unity}"
export LOGOS_IOS_BUILD_NUMBER="${1:?Usage: bash Tools/build-ios.sh BUILD_NUMBER [APP_VERSION]}"
export LOGOS_IOS_VERSION="${2:-}"
export LOGOS_IOS_OUTPUT="$root/Builds/iOS-$LOGOS_IOS_BUILD_NUMBER"

if [[ "$(uname -s)" != Darwin ]]; then
  echo "Run this command on macOS with Unity iOS Build Support and Xcode." >&2
  exit 1
fi
if [[ ! "$LOGOS_IOS_BUILD_NUMBER" =~ ^[1-9][0-9]*$ || ! -x "$unity" ]]; then
  echo "Use a positive integer build number and install Unity $version with iOS Build Support." >&2
  exit 1
fi
if [[ -e "$LOGOS_IOS_OUTPUT" ]]; then
  echo "Output already exists: $LOGOS_IOS_OUTPUT" >&2
  exit 1
fi
if ! command -v pod >/dev/null; then
  echo "Install CocoaPods and ensure pod is on PATH." >&2
  exit 1
fi

output_parent="$(dirname "$LOGOS_IOS_OUTPUT")"
mkdir -p "$output_parent"
log="$output_parent/ios-$LOGOS_IOS_BUILD_NUMBER.log"
if ! "$unity" -batchmode -quit -projectPath "$root" -buildTarget iOS -executeMethod LogosIosBuild.Export -logFile "$log"; then
  tail -n 80 "$log" >&2
  exit 1
fi
if [[ ! -d "$LOGOS_IOS_OUTPUT/Unity-iPhone.xcworkspace" && -f "$LOGOS_IOS_OUTPUT/Podfile" ]]; then
  (cd "$LOGOS_IOS_OUTPUT" && pod install)
fi
workspace="$LOGOS_IOS_OUTPUT/Unity-iPhone.xcworkspace"
if [[ ! -d "$workspace" ]]; then
  echo "CocoaPods workspace was not generated. Check $log." >&2
  exit 1
fi
xcodebuild -workspace "$workspace" -scheme Unity-iPhone -configuration Release \
  -destination 'generic/platform=iOS' -archivePath "$LOGOS_IOS_OUTPUT/LogosCardGame.xcarchive" \
  -allowProvisioningUpdates archive
open "$LOGOS_IOS_OUTPUT/LogosCardGame.xcarchive"
