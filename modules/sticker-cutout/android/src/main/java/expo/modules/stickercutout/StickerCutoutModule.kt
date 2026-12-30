package expo.modules.stickercutout

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.PorterDuffColorFilter
import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.segmentation.subject.SubjectSegmentation
import com.google.mlkit.vision.segmentation.subject.SubjectSegmenterOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.FileOutputStream
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.roundToInt
import kotlin.math.sin

/** Lifts the subject out of a photograph and gives it a white die-cut border, as a PNG. */
class StickerCutoutModule : Module() {
  private val segmenter by lazy {
    SubjectSegmentation.getClient(
      SubjectSegmenterOptions.Builder().enableForegroundBitmap().build()
    )
  }

  override fun definition() = ModuleDefinition {
    Name("StickerCutout")

    // Resolves true when a sticker was written to `dest`, false when the photograph has no clear subject.
    AsyncFunction("cutOut") { src: String, dest: String, promise: Promise ->
      val photo = decode(path(src))
      if (photo == null) {
        promise.resolve(false)
        return@AsyncFunction
      }
      segmenter.process(InputImage.fromBitmap(photo, 0))
        .addOnSuccessListener { result ->
          try {
            val cut = result.foregroundBitmap?.let { crop(it) }
            // A subject smaller than this is a speck, not an object.
            if (cut == null || cut.width * cut.height < photo.width * photo.height / 50) {
              promise.resolve(false)
              return@addOnSuccessListener
            }
            val sticker = outline(cut, max(4, (max(cut.width, cut.height) * 0.022f).roundToInt()))
            val file = File(path(dest))
            file.parentFile?.mkdirs()
            FileOutputStream(file).use { sticker.compress(Bitmap.CompressFormat.PNG, 100, it) }
            promise.resolve(true)
          } catch (e: Exception) {
            promise.reject("ERR_CUTOUT", e.message, e)
          }
        }
        .addOnFailureListener { e -> promise.reject("ERR_CUTOUT", e.message, e) }
    }
  }

  private fun path(uri: String): String = Uri.parse(uri).path ?: uri

  /** The photograph at no more than 1024px on its long edge: plenty for a sticker, quick to segment. */
  private fun decode(path: String): Bitmap? {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(path, bounds)
    var sample = 1
    while (max(bounds.outWidth, bounds.outHeight) / (sample * 2) >= 1024) sample *= 2
    return BitmapFactory.decodeFile(path, BitmapFactory.Options().apply { inSampleSize = sample })
  }

  /** Trims the transparent margin around the subject. Null when nothing is left. */
  private fun crop(bitmap: Bitmap): Bitmap? {
    val w = bitmap.width
    val h = bitmap.height
    val pixels = IntArray(w * h)
    bitmap.getPixels(pixels, 0, w, 0, 0, w, h)
    var left = w; var top = h; var right = -1; var bottom = -1
    for (y in 0 until h) for (x in 0 until w) {
      if (Color.alpha(pixels[y * w + x]) > 24) {
        if (x < left) left = x
        if (x > right) right = x
        if (y < top) top = y
        if (y > bottom) bottom = y
      }
    }
    if (right < left) return null
    return Bitmap.createBitmap(bitmap, left, top, right - left + 1, bottom - top + 1)
  }

  /** A white silhouette stamped round the subject in a ring, then the subject on top. */
  private fun outline(cut: Bitmap, r: Int): Bitmap {
    val out = Bitmap.createBitmap(cut.width + r * 2, cut.height + r * 2, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(out)
    val white = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG).apply {
      colorFilter = PorterDuffColorFilter(Color.WHITE, PorterDuff.Mode.SRC_IN)
    }
    val steps = 24
    for (i in 0 until steps) {
      val a = 2 * Math.PI * i / steps
      canvas.drawBitmap(cut, r + r * cos(a).toFloat(), r + r * sin(a).toFloat(), white)
    }
    canvas.drawBitmap(cut, r.toFloat(), r.toFloat(), white)
    canvas.drawBitmap(cut, r.toFloat(), r.toFloat(), Paint(Paint.FILTER_BITMAP_FLAG))
    return out
  }
}
