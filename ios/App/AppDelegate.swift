import UIKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let w = PenWindow(frame: UIScreen.main.bounds)
        let c = WebViewController()
        w.rootViewController = c
        w.makeKeyAndVisible()
        w.web = c.web   // 畫面載入後才有
        window = w
        return true
    }
}
