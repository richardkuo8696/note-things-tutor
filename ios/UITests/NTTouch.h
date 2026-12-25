#import <XCTest/XCTest.h>

/// 真的手指事件（走 iPadOS 的觸控流程，不是網頁裡假造的），時間點可以精確指定。只在測試用。
/// XCTest 公開的手勢做不到連續快寫和指定的兩指軌跡，所以用它內部的 XCPointerEventPath。
@interface NTTouch : NSObject
/// paths：每一筆是 [[秒, x, y], …]，第一點按下、最後一點放開
+ (nullable NSString *)play:(nonnull NSArray<NSArray<NSArray<NSNumber *> *> *> *)paths orientation:(long long)orientation;
@end
