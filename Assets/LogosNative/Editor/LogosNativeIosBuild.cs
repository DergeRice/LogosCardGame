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
            var simulator = Environment.GetEnvironmentVariable("LOGOS_IOS_SIMULATOR") == "1";
            var oldSdk = PlayerSettings.iOS.sdkVersion;
            var oldArchitecture = PlayerSettings.iOS.simulatorSdkArchitecture;
            var oldId = PlayerSettings.GetApplicationIdentifier(UnityEditor.Build.NamedBuildTarget.iOS);
            var oldVersion = PlayerSettings.bundleVersion;
            var oldBuild = PlayerSettings.iOS.buildNumber;
            var oldTeam = PlayerSettings.iOS.appleDeveloperTeamID;
            var oldSigning = PlayerSettings.iOS.appleEnableAutomaticSigning;
            var oldTarget = PlayerSettings.iOS.targetOSVersionString;
            try {
                PlayerSettings.iOS.sdkVersion = simulator ? iOSSdkVersion.SimulatorSDK : iOSSdkVersion.DeviceSDK;
                if (simulator) PlayerSettings.iOS.simulatorSdkArchitecture = AppleMobileArchitectureSimulator.ARM64;
                var config = JsonUtility.FromJson<LogosCommerceBridge.Settings>(originalSettings);
                config.commerceEnabled = Environment.GetEnvironmentVariable("LOGOS_IOS_COMMERCE_ENABLED") == "1";
                File.WriteAllText(settingsPath, JsonUtility.ToJson(config));
                AssetDatabase.ImportAsset(settingsPath);
                PlayerSettings.SetApplicationIdentifier(UnityEditor.Build.NamedBuildTarget.iOS, "com.baragames.logoscardgame");
                PlayerSettings.iOS.buildNumber = buildNumber;
                PlayerSettings.bundleVersion = Environment.GetEnvironmentVariable("LOGOS_IOS_VERSION") ?? oldVersion;
                PlayerSettings.iOS.appleDeveloperTeamID = "78KBLJG22W";
                PlayerSettings.iOS.appleEnableAutomaticSigning = true;
                PlayerSettings.iOS.targetOSVersionString = "15.0";
                Directory.CreateDirectory("Builds");
                var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions {
                    scenes = new[] { "Assets/01.Scene/6.WebBattleScreen.unity" },
                    target = BuildTarget.iOS,
                    locationPathName = (simulator ? "Builds/iOS-Simulator-" : "Builds/iOS-") + buildNumber,
                    options = BuildOptions.None
                });
                if (report.summary.result != BuildResult.Succeeded) throw new Exception("Unity iOS build failed: " + report.summary.result);
#if UNITY_IOS
                // Only this web-only player omits the legacy stamina reminder permission prompt.
                var plistPath = Path.Combine(report.summary.outputPath, "Info.plist");
                var plist = new UnityEditor.iOS.Xcode.PlistDocument();
                plist.ReadFromFile(plistPath);
                plist.root.SetBoolean("UnityNotificationRequestAuthorizationOnAppLaunch", false);
                plist.root.SetString("CFBundleDevelopmentRegion", "en");
                var languages = plist.root.CreateArray("CFBundleLocalizations");
                foreach (var language in new[] { "en", "ko", "zh-Hant", "ja" }) languages.AddString(language);
                plist.WriteToFile(plistPath);
#endif
                Debug.Log("LOGOS_IOS_BUILD_OK");
            } finally {
                PlayerSettings.iOS.simulatorSdkArchitecture = oldArchitecture;
                PlayerSettings.iOS.sdkVersion = oldSdk;
                PlayerSettings.SetApplicationIdentifier(UnityEditor.Build.NamedBuildTarget.iOS, oldId);
                PlayerSettings.bundleVersion = oldVersion;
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
