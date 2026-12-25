import UIKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let w = PenWindow(frame: UIScreen.main.bounds)
        let c = WebViewController()
        w.rootViewController = c
        w.web = c.web
        w.makeKeyAndVisible()
        window = w
        return true
    }
}
