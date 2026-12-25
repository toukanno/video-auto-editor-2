import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

let size = 1024
let colorSpace = CGColorSpace(name: CGColorSpace.sRGB)!
let context = CGContext(
    data: nil, width: size, height: size, bitsPerComponent: 8,
    bytesPerRow: size * 4, space: colorSpace,
    bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
)!
let palette = [
    CGColor(srgbRed: 0.11, green: 0.17, blue: 0.32, alpha: 1),
    CGColor(srgbRed: 0.30, green: 0.18, blue: 0.54, alpha: 1)
]
context.addPath(CGPath(roundedRect: CGRect(x: 48, y: 48, width: 928, height: 928),
                       cornerWidth: 210, cornerHeight: 210, transform: nil))
context.clip()
context.drawLinearGradient(CGGradient(colorsSpace: colorSpace, colors: palette as CFArray, locations: nil)!,
                           start: CGPoint(x: 80, y: 90), end: CGPoint(x: 950, y: 940), options: [])
context.setStrokeColor(CGColor(srgbRed: 0.76, green: 0.72, blue: 1, alpha: 1))
context.setLineWidth(30)
context.addPath(CGPath(roundedRect: CGRect(x: 260, y: 294, width: 504, height: 436),
                       cornerWidth: 74, cornerHeight: 74, transform: nil))
context.strokePath()
context.move(to: CGPoint(x: 464, y: 620))
context.addLine(to: CGPoint(x: 622, y: 520))
context.addLine(to: CGPoint(x: 464, y: 420))
context.closePath()
context.setFillColor(CGColor(srgbRed: 0.98, green: 0.97, blue: 1, alpha: 1))
context.fillPath()
context.setLineCap(.round)
context.setLineWidth(24)
context.move(to: CGPoint(x: 339, y: 353))
context.addLine(to: CGPoint(x: 423, y: 353))
context.move(to: CGPoint(x: 464, y: 353))
context.addLine(to: CGPoint(x: 679, y: 353))
context.strokePath()
let destination = CGImageDestinationCreateWithURL(
    URL(fileURLWithPath: CommandLine.arguments[1]) as CFURL, UTType.png.identifier as CFString, 1, nil
)!
CGImageDestinationAddImage(destination, context.makeImage()!, nil)
exit(CGImageDestinationFinalize(destination) ? 0 : 1)
