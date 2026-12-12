#if UNITY_IOS
using System;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEditor.Callbacks;
using UnityEditor.iOS.Xcode;

public static class LogosIosBuild
{
    private const string BundleId = "com.baragames.logoscardgame";
    private const string Team = "78KBLJG22W";
    private const string GoogleIosId = "434352222825-0jtotd5uhmq1so4pqkh9q9cqdsu3amfc.apps.googleusercontent.com";
    private const string GoogleServerId = "434352222825-s9v4l9gqmfum6gkkgln23n5cpopdj6qm.apps.googleusercontent.com";

    public static void Export()
    {
        string output = Environment.GetEnvironmentVariable("LOGOS_IOS_OUTPUT");
        string build = Environment.GetEnvironmentVariable("LOGOS_IOS_BUILD_NUMBER");
        if (string.IsNullOrEmpty(output) || string.IsNullOrEmpty(build))
            throw new BuildFailedException("Set LOGOS_IOS_OUTPUT and LOGOS_IOS_BUILD_NUMBER.");
        var scenes = EditorBuildSettings.scenes.Where(scene => scene.enabled).Select(scene => scene.path).ToArray();
        if (!scenes.Contains("Assets/01.Scene/6.WebBattleScreen.unity"))
            throw new BuildFailedException("Web Battle scene is missing from Build Settings.");

        PlayerSettings.SetApplicationIdentifier(UnityEditor.Build.NamedBuildTarget.iOS, BundleId);
        PlayerSettings.iOS.appleDeveloperTeamID = Team;
        PlayerSettings.iOS.appleEnableAutomaticSigning = true;
        PlayerSettings.iOS.buildNumber = build;
        string version = Environment.GetEnvironmentVariable("LOGOS_IOS_VERSION");
        if (!string.IsNullOrEmpty(version)) PlayerSettings.bundleVersion = version;
        var result = BuildPipeline.BuildPlayer(scenes, output, BuildTarget.iOS, BuildOptions.None);
        if (result.summary.result != BuildResult.Succeeded)
            throw new BuildFailedException("iOS export failed. See the Unity log.");
    }

    [PostProcessBuild(60)]
    public static void ConfigureXcode(BuildTarget target, string output)
    {
        if (target != BuildTarget.iOS) return;
        string projectPath = PBXProject.GetPBXProjectPath(output);
        var project = new PBXProject();
        project.ReadFromFile(projectPath);
        string framework = project.GetUnityFrameworkTargetGuid();
        project.AddFrameworkToProject(framework, "WebKit.framework", false);
        project.AddFrameworkToProject(framework, "AuthenticationServices.framework", false);
        project.AddFrameworkToProject(framework, "StoreKit.framework", false);
        project.SetBuildProperty(framework, "SWIFT_VERSION", "5.0");
        project.SetBuildProperty(framework, "SWIFT_INSTALL_OBJC_HEADER", "YES");
        project.SetBuildProperty(framework, "SWIFT_OBJC_INTERFACE_HEADER_NAME", "UnityFramework-Swift.h");
        project.SetBuildProperty(project.GetUnityMainTargetGuid(), "ALWAYS_EMBED_SWIFT_STANDARD_LIBRARIES", "YES");
        project.SetBuildProperty(framework, "CLANG_ENABLE_OBJC_ARC", "YES");
        project.WriteToFile(projectPath);

        string mainTarget = project.GetUnityMainTargetGuid();
        string entitlements = project.GetBuildPropertyForAnyConfig(mainTarget, "CODE_SIGN_ENTITLEMENTS");
        var capabilities = new ProjectCapabilityManager(projectPath,
            string.IsNullOrEmpty(entitlements) ? "LogosApp.entitlements" : entitlements, null, mainTarget);
        capabilities.AddSignInWithApple();
        capabilities.WriteToFile();

        const string assetPath = "Unity-iPhone/Images.xcassets";
        string catalog = Path.Combine(output, assetPath);
        bool existingCatalog = Directory.Exists(catalog);
        string icons = Path.Combine(catalog, "AppIcon.appiconset");
        Directory.CreateDirectory(icons);
        File.Copy("Assets/Editor/LogosIosAppIcon.png", Path.Combine(icons, "AppIcon.png"), true);
        File.WriteAllText(Path.Combine(icons, "Contents.json"),
            "{\"images\":[{\"filename\":\"AppIcon.png\",\"idiom\":\"universal\",\"platform\":\"ios\",\"size\":\"1024x1024\"}],\"info\":{\"author\":\"xcode\",\"version\":1}}");
        project.ReadFromFile(projectPath);
        if (!existingCatalog)
            project.AddFileToBuild(mainTarget, project.AddFile(assetPath, assetPath));
        project.SetBuildProperty(mainTarget, "ASSETCATALOG_COMPILER_APPICON_NAME", "AppIcon");
        project.WriteToFile(projectPath);

        string plistPath = Path.Combine(output, "Info.plist");
        var plist = new PlistDocument();
        plist.ReadFromFile(plistPath);
        plist.root.SetString("GIDClientID", GoogleIosId);
        plist.root.SetString("GIDServerClientID", GoogleServerId);
        var urlTypes = plist.root.values.TryGetValue("CFBundleURLTypes", out var existing)
            ? existing.AsArray() : plist.root.CreateArray("CFBundleURLTypes");
        var urlType = urlTypes.AddDict();
        urlType.SetString("CFBundleTypeRole", "Editor");
        urlType.CreateArray("CFBundleURLSchemes").AddString("com.googleusercontent.apps.434352222825-0jtotd5uhmq1so4pqkh9q9cqdsu3amfc");
        plist.WriteToFile(plistPath);
    }
}
#endif
