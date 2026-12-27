#if UNITY_IOS
using System.IO;
using UnityEditor;
using UnityEditor.Callbacks;
using UnityEditor.iOS.Xcode;

namespace Logos.Native.Editor
{
    public static class LogosIosPostprocess
    {
        [PostProcessBuild(100)]
        public static void AddAppleSignIn(BuildTarget target, string path)
        {
            if (target != BuildTarget.iOS) return;
            var projectPath = PBXProject.GetPBXProjectPath(path);
            var project = new PBXProject();
            project.ReadFromFile(projectPath);
            project.AddFrameworkToProject(project.GetUnityFrameworkTargetGuid(), "WebKit.framework", false);
            project.WriteToFile(projectPath);
            var manager = new ProjectCapabilityManager(projectPath, "Logos.entitlements", null, project.GetUnityMainTargetGuid());
            manager.AddSignInWithApple();
            manager.WriteToFile();
        }
    }
}
#endif
