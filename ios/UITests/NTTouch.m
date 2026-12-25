#import "NTTouch.h"

@protocol NTPath <NSObject>
- (id)initForTouchAtPoint:(CGPoint)p offset:(double)t;
- (void)moveToPoint:(CGPoint)p atOffset:(double)t;
- (void)liftUpAtOffset:(double)t;
@end
@protocol NTRecord <NSObject>
- (id)initWithName:(NSString *)name interfaceOrientation:(long long)o;
- (void)addPointerEventPath:(id)path;
- (BOOL)synthesizeWithError:(NSError **)e;
@end

@implementation NTTouch
+ (NSString *)play:(NSArray *)paths orientation:(long long)orientation {
    id<NTRecord> rec = [(id<NTRecord>)[NSClassFromString(@"XCSynthesizedEventRecord") alloc] initWithName:@"nt" interfaceOrientation:orientation];
    if (!rec) return @"XCSynthesizedEventRecord 不能用";
    for (NSArray<NSArray<NSNumber *> *> *pts in paths) {
        id<NTPath> path = nil;
        double t = 0;
        for (NSArray<NSNumber *> *q in pts) {
            CGPoint p = CGPointMake(q[1].doubleValue, q[2].doubleValue);
            t = q[0].doubleValue;
            if (path) [path moveToPoint:p atOffset:t];
            else path = [(id<NTPath>)[NSClassFromString(@"XCPointerEventPath") alloc] initForTouchAtPoint:p offset:t];
        }
        [path liftUpAtOffset:t + 0.008];
        [rec addPointerEventPath:path];
    }
    NSError *e = nil;
    return [rec synthesizeWithError:&e] ? nil : (e.description ?: @"送不出觸控");
}
@end
