import SwiftUI

@main
struct NihongoJouzuApp: App {
    var body: some Scene {
        WindowGroup { LearningView().ignoresSafeArea(.container, edges: .all) }
    }
}

struct LearningView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> LearningViewController {
        LearningViewController()
    }
    func updateUIViewController(_ controller: LearningViewController, context: Context) {}
}
