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
            var buildNumber = Environment.GetEnvironmentVariable("LOGOS_IOS_BUILD_NUMBER") ?? "122";
            if (!int.TryParse(buildNumber, out var number) || number <= 0 || number.ToString() != buildNumber)
                throw new ArgumentException("LOGOS_IOS_BUILD_NUMBER must be a positive integer.");
            const string settingsPath = "Assets/LogosNative/Resources/LogosNativeSettings.json";
            var originalSettings = File.ReadAllText(settingsPath);
            var oldId = PlayerSettings.GetApplicationIdentifier(UnityEditor.Build.NamedBuildTarget.iOS);
            var oldBuild = PlayerSettings.iOS.buildNumber;
            var oldTeam = PlayerSettings.iOS.appleDeveloperTeamID;
            var oldSigning = PlayerSettings.iOS.appleEnableAutomaticSigning;
            var oldTarget = PlayerSettings.iOS.targetOSVersionString;
            try {
                var config = JsonUtility.FromJson<LogosCommerceBridge.Settings>(originalSettings);
                config.commerceEnabled = Environment.GetEnvironmentVariable("LOGOS_IOS_COMMERCE_ENABLED") == "1";
                File.WriteAllText(settingsPath, JsonUtility.ToJson(config));
                AssetDatabase.ImportAsset(settingsPath);
                PlayerSettings.SetApplicationIdentifier(UnityEditor.Build.NamedBuildTarget.iOS, "com.baragames.logoscardgame");
                PlayerSettings.iOS.buildNumber = buildNumber;
                PlayerSettings.iOS.appleDeveloperTeamID = "78KBLJG22W";
                PlayerSettings.iOS.appleEnableAutomaticSigning = true;
                PlayerSettings.iOS.targetOSVersionString = "15.0";
                Directory.CreateDirectory("Builds");
                var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions {
                    scenes = new[] { "Assets/01.Scene/6.WebBattleScreen.unity" },
                    target = BuildTarget.iOS,
                    locationPathName = "Builds/iOS-" + buildNumber,
                    options = BuildOptions.None
                });
                if (report.summary.result != BuildResult.Succeeded) throw new Exception("Unity iOS build failed: " + report.summary.result);
                Debug.Log("LOGOS_IOS_BUILD_OK");
            } finally {
                PlayerSettings.SetApplicationIdentifier(UnityEditor.Build.NamedBuildTarget.iOS, oldId);
                PlayerSettings.iOS.buildNumber = oldBuild;
                PlayerSettings.iOS.appleDeveloperTeamID = oldTeam;
                PlayerSettings.iOS.appleEnableAutomaticSigning = oldSigning;
                PlayerSettings.iOS.targetOSVersionString = oldTarget;
                File.WriteAllText(settingsPath, originalSettings);
                AssetDatabase.ImportAsset(settingsPath);
            }
        }
    }
}
