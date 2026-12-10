/* ==========================================================================
   HeartLink Gift Studio — Smart Cloudinary Direct Media Uploader
   - Direct Browser Unsigned Upload to Cloudinary (NEVER saves Base64 in Firebase)
   - Images: Any size accepted; gentle Canvas compression ONLY if > 9MB
   - Videos: Browser duration check BEFORE upload; hard cap 120 seconds (2 min)
   - Audio: Validated <= 15MB and <= 6 minutes (360s)
   - Real-time XMLHttpRequest upload progress bar (0% -> 100%)
   ========================================================================== */
(function (global, document) {
  "use strict";

  var IMAGE_COMPRESS_THRESHOLD = 9 * 1024 * 1024; /* 9 MB */
  var IMAGE_TARGET_MAX_BYTES = 8.6 * 1024 * 1024;
  var VIDEO_MAX_DURATION_SEC = 120; /* 2 minutes strictly */
  var AUDIO_MAX_BYTES = 15 * 1024 * 1024; /* 15 MB */
  var AUDIO_MAX_DURATION_SEC = 360; /* 6 minutes */

  function readMediaDuration(file, tagName) {
    return new Promise(function (resolve, reject) {
      var objectUrl = URL.createObjectURL(file);
      var el = document.createElement(tagName);
      el.preload = "metadata";
      el.muted = true;

      var settled = false;
      var cleanup = function () {
        try { URL.revokeObjectURL(objectUrl); } catch (e) {}
        el.removeAttribute("src");
        try { el.load(); } catch (e) {}
      };

      var timer = global.setTimeout(function () {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error("تعذر قراءة مدة الملف. تأكد أن صيغة الملف مدعومة وحاول مرة أخرى."));
      }, 15000);

      el.onloadedmetadata = function () {
        if (settled) return;
        settled = true;
        global.clearTimeout(timer);
        var duration = Number(el.duration);
        cleanup();
        if (!isFinite(duration) || duration <= 0) {
          reject(new Error("تعذر التحقق من مدة الملف. جرّب ملفاً آخر بصيغة MP4 أو MP3."));
          return;
        }
        resolve(duration);
      };

      el.onerror = function () {
        if (settled) return;
        settled = true;
        global.clearTimeout(timer);
        cleanup();
        reject(new Error("صيغة الملف غير مدعومة في المتصفح. يرجى اختيار ملف آخر."));
      };

      el.src = objectUrl;
    });
  }

  function loadImageElement(file) {
    return new Promise(function (resolve, reject) {
      var objectUrl = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(objectUrl);
        resolve(img);
      };
      img.onerror = function () {
        URL.revokeObjectURL(objectUrl);
        reject(new Error("تعذر قراءة الصورة، تأكد أن الملف صورة صالحة."));
      };
      img.src = objectUrl;
    });
  }

  function canvasToBlob(canvas, quality) {
    return new Promise(function (resolve, reject) {
      if (typeof canvas.toBlob === "function") {
        canvas.toBlob(function (blob) {
          if (blob) resolve(blob);
          else reject(new Error("فشل ضغط الصورة."));
        }, "image/jpeg", quality);
      } else {
        reject(new Error("المتصفح لا يدعم ضغط الصور."));
      }
    });
  }

  /* Gentle Canvas compression ONLY when image > 9MB (keeps full quality for normal photos) */
  function compressImageIfNeeded(file, onStage) {
    if (!file || file.size <= IMAGE_COMPRESS_THRESHOLD) {
      return Promise.resolve(file);
    }

    if (typeof onStage === "function") {
      onStage("جاري ضغط الصورة تلقائياً بجودة عالية لتناسب الرفع...");
    }

    return loadImageElement(file).then(function (img) {
      var maxDim = 2560;
      var w = img.naturalWidth || img.width || 1920;
      var h = img.naturalHeight || img.height || 1080;

      if (w > maxDim || h > maxDim) {
        var scale = Math.min(maxDim / w, maxDim / h);
        w = Math.max(1, Math.round(w * scale));
        h = Math.max(1, Math.round(h * scale));
      }

      var canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      var ctx = canvas.getContext("2d");
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      var qualities = [0.88, 0.8, 0.72, 0.62];
      var attempt = function (idx) {
        return canvasToBlob(canvas, qualities[idx]).then(function (blob) {
          if (blob.size <= IMAGE_TARGET_MAX_BYTES || idx >= qualities.length - 1) {
            var baseName = String(file.name || "photo").replace(/\.[^.]+$/, "");
            try {
              return new File([blob], baseName + ".jpg", { type: "image/jpeg" });
            } catch (e) {
              blob.name = baseName + ".jpg";
              return blob;
            }
          }
          return attempt(idx + 1);
        });
      };

      return attempt(0);
    });
  }

  function validateAndPrepareFile(file, mediaType, onStage) {
    if (!file) {
      return Promise.reject(new Error("لم يتم اختيار أي ملف."));
    }

    if (mediaType === "image") {
      if (file.type && file.type.indexOf("image/") !== 0) {
        return Promise.reject(new Error("يرجى اختيار ملف صورة صالح (JPG / PNG / WebP)."));
      }
      return compressImageIfNeeded(file, onStage).then(function (prepared) {
        return { file: prepared, duration: null };
      });
    }

    if (mediaType === "video") {
      if (file.type && file.type.indexOf("video/") !== 0) {
        return Promise.reject(new Error("يرجى اختيار ملف فيديو صالح (MP4 / WebM / MOV)."));
      }
      if (typeof onStage === "function") onStage("جاري فحص مدة الفيديو...");
      return readMediaDuration(file, "video").then(function (duration) {
        if (duration > VIDEO_MAX_DURATION_SEC) {
          throw new Error("مدة الفيديو يجب ألا تزيد عن دقيقتين");
        }
        return { file: file, duration: duration };
      });
    }

    if (mediaType === "audio") {
      if (file.type && file.type.indexOf("audio/") !== 0) {
        return Promise.reject(new Error("يرجى اختيار ملف صوتي صالح (MP3 / M4A / WAV / OGG)."));
      }
      if (file.size > AUDIO_MAX_BYTES) {
        return Promise.reject(new Error("حجم الملف الصوتي يجب ألا يتجاوز 15 ميجابايت (15MB)."));
      }
      if (typeof onStage === "function") onStage("جاري فحص مدة الملف الصوتي...");
      return readMediaDuration(file, "audio").then(function (duration) {
        if (duration > AUDIO_MAX_DURATION_SEC) {
          throw new Error("مدة الأغنية أو الملف الصوتي يجب ألا تزيد عن 6 دقائق.");
        }
        return { file: file, duration: duration };
      });
    }

    return Promise.reject(new Error("نوع الملف غير مدعوم."));
  }

  function requestSignedUploadTicket(mediaType) {
    return global.fetch("/api/cloudinary-sign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mediaType: mediaType })
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (res.ok && data && data.signature && data.apiKey && data.uploadUrl) {
          return { ok: true, ticket: data };
        }
        if (res.status === 429) {
          throw new Error(data.error || "تم تجاوز حد رفع الملفات مؤقتاً. حاول لاحقاً.");
        }
        return { ok: false, status: res.status, error: data.error || "" };
      });
    }).catch(function (err) {
      if (err && err.message && err.message.indexOf("تجاوز") !== -1) throw err;
      return { ok: false, status: 0, error: "" };
    });
  }

  function uploadFile(options) {
    var opts = options || {};
    var file = opts.file;
    var mediaType = opts.mediaType || "image";
    var onProgress = typeof opts.onProgress === "function" ? opts.onProgress : function () {};
    var onStage = typeof opts.onStage === "function" ? opts.onStage : function () {};

    var cfg = global.HeartLinkStudioConfig
      ? global.HeartLinkStudioConfig.getCloudinaryConfig()
      : { configured: false, uploadUrl: "", uploadPreset: "" };

    return validateAndPrepareFile(file, mediaType, onStage).then(function (prepared) {
      onStage("جاري تجهيز تصريح الرفع الآمن...");
      return requestSignedUploadTicket(mediaType).then(function (signedRes) {
        if (!signedRes.ok && !cfg.configured) {
          throw new Error(
            signedRes.error || "خدمة الرفع الآمن غير متاحة حالياً. يمكنك مؤقتاً استخدام خيار لصق رابط مباشر."
          );
        }

        return new Promise(function (resolve, reject) {
          onStage("جاري الرفع الآمن إلى Cloudinary...");
          onProgress(2);

          var formData = new FormData();
          formData.append("file", prepared.file);
          var targetUrl = cfg.uploadUrl;

          if (signedRes.ok && signedRes.ticket) {
            var t = signedRes.ticket;
            targetUrl = t.uploadUrl;
            formData.append("api_key", t.apiKey);
            formData.append("timestamp", String(t.timestamp));
            formData.append("signature", t.signature);
            formData.append("folder", t.folder);
            formData.append("allowed_formats", t.allowedFormats);
          } else {
            formData.append("upload_preset", cfg.uploadPreset);
            formData.append("folder", "heartlink_studio/" + mediaType);
          }

          var xhr = new XMLHttpRequest();
          xhr.open("POST", targetUrl, true);

          xhr.upload.onprogress = function (event) {
            if (event && event.lengthComputable && event.total > 0) {
              var pct = Math.min(99, Math.max(2, Math.round((event.loaded / event.total) * 100)));
              onProgress(pct);
            }
          };

          xhr.onload = function () {
            var parsed = null;
            try { parsed = JSON.parse(xhr.responseText || "{}"); } catch (e) {}

            if (xhr.status >= 200 && xhr.status < 300 && parsed && parsed.secure_url) {
              var cleanUrl = global.HeartLinkStudioConfig
                ? global.HeartLinkStudioConfig.safeMediaUrl(parsed.secure_url)
                : String(parsed.secure_url);

              if (!cleanUrl) {
                reject(new Error("تم استلام رابط غير آمن من الخادم."));
                return;
              }
              onProgress(100);
              resolve({
                url: cleanUrl,
                bytes: Number(parsed.bytes || prepared.file.size || 0),
                duration: parsed.duration || prepared.duration || null,
                resourceType: String(parsed.resource_type || mediaType)
              });
            } else {
              var errMsg = (parsed && parsed.error && parsed.error.message)
                ? String(parsed.error.message)
                : "تعذر رفع الملف إلى Cloudinary (كود " + xhr.status + ").";
              reject(new Error(errMsg));
            }
          };

          xhr.onerror = function () {
            reject(new Error("تعذر الاتصال بخادم الرفع. تأكد من الإنترنت وحاول مرة أخرى."));
          };

          xhr.onabort = function () {
            reject(new Error("تم إلغاء رفع الملف."));
          };

          xhr.send(formData);
        });
      });
    });
  }

  global.HeartLinkStudioMedia = Object.freeze({
    IMAGE_COMPRESS_THRESHOLD: IMAGE_COMPRESS_THRESHOLD,
    VIDEO_MAX_DURATION_SEC: VIDEO_MAX_DURATION_SEC,
    AUDIO_MAX_BYTES: AUDIO_MAX_BYTES,
    AUDIO_MAX_DURATION_SEC: AUDIO_MAX_DURATION_SEC,
    uploadFile: uploadFile,
    validateAndPrepareFile: validateAndPrepareFile
  });
})(window, document);
