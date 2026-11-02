using System;
using System.IO;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEngine;

namespace Logos.Native.Editor
{
    public static class LogosNativeIosBuild
    {
        public static void Build()
        {
            const string settingsPath = "Assets/LogosNative/Resources/LogosNativeSettings.json";
            var originalSettings = File.ReadAllText(settingsPath);
            var originalPlayerSettings = File.ReadAllBytes("ProjectSettings/ProjectSettings.asset");
            var oldId = PlayerSettings.GetApplicationIdentifier(UnityEditor.Build.NamedBuildTarget.iOS);
            try {
                var config = JsonUtility.FromJson<LogosCommerceBridge.Settings>(originalSettings);
                config.iosLevelPlayAppKey = Environment.GetEnvironmentVariable("LOGOS_LEVELPLAY_IOS_APP_KEY") ?? "";
                config.iosRewardedAdUnitId = Environment.GetEnvironmentVariable("LOGOS_LEVELPLAY_IOS_REWARDED_ID") ?? "";
                config.commerceEnabled = Environment.GetEnvironmentVariable("LOGOS_IOS_COMMERCE_ENABLED") == "1";
                File.WriteAllText(settingsPath, JsonUtility.ToJson(config));
                AssetDatabase.ImportAsset(settingsPath);
                PlayerSettings.SetApplicationIdentifier(UnityEditor.Build.NamedBuildTarget.iOS, "com.baragames.logoscardgame");
                PlayerSettings.iOS.targetOSVersionString = "15.0";
                Directory.CreateDirectory("Builds");
                var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions {
                    scenes = new[] { "Assets/01.Scene/6.WebBattleScreen.unity" },
                    target = BuildTarget.iOS,
                    locationPathName = "Builds/iOS",
                    options = BuildOptions.None
                });
                if (report.summary.result != BuildResult.Succeeded) throw new Exception("Unity iOS build failed: " + report.summary.result);
                Debug.Log("LOGOS_IOS_BUILD_OK");
            } finally {
                PlayerSettings.SetApplicationIdentifier(UnityEditor.Build.NamedBuildTarget.iOS, oldId);
                File.WriteAllBytes("ProjectSettings/ProjectSettings.asset", originalPlayerSettings);
                File.WriteAllText(settingsPath, originalSettings);
                AssetDatabase.ImportAsset(settingsPath);
            }
        }
    }
}
