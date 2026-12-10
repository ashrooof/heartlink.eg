(function (global, document) {
  "use strict";

  var proxyHostPattern = /(^|\.)wsrv\.nl$|^i[0-2]\.wp\.com$/i;
  var top4topHostPattern = /(^|\.)top4top\.io$/i;
  var fallbackImage = "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#18181b"/><stop offset="1" stop-color="#09090b"/></linearGradient></defs><rect width="640" height="420" rx="28" fill="url(#g)"/><path d="M320 292 167 163c-48-41-48-104 0-139 44-31 101-20 153 28 52-48 109-59 153-28 48 35 48 98 0 139z" fill="none" stroke="#a1a1aa" stroke-width="18" stroke-linejoin="round"/><text x="320" y="370" fill="#a1a1aa" font-family="Arial,sans-serif" font-size="28" text-anchor="middle">HeartLink</text></svg>'
  );

  function parseImageUrl(value) {
    if (!value || /^(?:data|blob):/i.test(String(value).trim())) return null;
    try {
      var url = new URL(String(value).trim(), document.baseURI);
      if ((url.protocol !== "http:" && url.protocol !== "https:") || url.username || url.password) return null;
      return url;
    } catch (error) {
      return null;
    }
  }

  function isTop4Top(url) {
    return top4topHostPattern.test(url.hostname);
  }

  function isImageProxy(url) {
    return proxyHostPattern.test(url.hostname);
  }

  function isPrivateHost(hostname) {
    var host = String(hostname || "").toLowerCase().replace(/\.$/, "");
    if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || /^\[[0-9a-f:]+\]$/i.test(host)) return true;
    var parts = host.split(".");
    if (parts.length !== 4 || parts.some(function (part) { return !/^\d{1,3}$/.test(part) || Number(part) > 255; })) return false;
    var octets = parts.map(Number);
    return octets[0] === 0 || octets[0] === 10 || octets[0] === 127 ||
      (octets[0] === 169 && octets[1] === 254) ||
      (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) ||
      (octets[0] === 192 && octets[1] === 168) || octets[0] >= 224;
  }

  function originalFromProxy(url) {
    if (url.hostname.toLowerCase() === "wsrv.nl") {
      return parseImageUrl(url.searchParams.get("url"));
    }
    if (/^i[0-2]\.wp\.com$/i.test(url.hostname)) {
      var sourcePath = url.pathname.replace(/^\/+/, "");
      return parseImageUrl("https://" + sourcePath + url.search);
    }
    return null;
  }

  function wsrvUrl(source) {
    var upstream = new URL(source.href);
    if (isTop4Top(upstream)) upstream.protocol = "http:";
    var proxy = new URL("https://wsrv.nl/");
    proxy.searchParams.set("url", upstream.href);
    return proxy.href;
  }

  function wordPressProxyUrl(source) {
    return "https://i0.wp.com/" + source.hostname + source.pathname + source.search;
  }

  function primaryProxyUrl(source) {
    return isTop4Top(source) ? wordPressProxyUrl(source) : wsrvUrl(source);
  }

  function fallbackCandidates(source) {
    if (isPrivateHost(source.hostname)) return [];
    if (isTop4Top(source)) return [wordPressProxyUrl(source), wsrvUrl(source), source.href];
    return [wsrvUrl(source), wordPressProxyUrl(source)];
  }

  function isLegacyImageSource(source) {
    return !isPrivateHost(source.hostname) && (source.protocol === "http:" || isTop4Top(source));
  }

  function removeNoReferrerMetadata() {
    document.querySelectorAll("meta[name]").forEach(function (meta) {
      if (meta.name.toLowerCase() === "referrer" && /^no-referrer$/i.test(meta.content.trim())) meta.remove();
    });
  }

  function insideScrollContainer(image) {
    var parent = image.parentElement;
    while (parent && parent !== document.body && parent !== document.documentElement) {
      var style = global.getComputedStyle(parent);
      if (/(?:auto|scroll|overlay)/i.test(style.overflowY + " " + style.overflow)) return true;
      parent = parent.parentElement;
    }
    return false;
  }

  function prepareLoading(image) {
    if (insideScrollContainer(image) && image.loading === "lazy") image.loading = "eager";
  }

  function setFallbackImage(image) {
    if (image.dataset.heartlinkFallbackApplied === "true") return;
    image.dataset.heartlinkFallbackApplied = "true";
    image.classList.add("heartlink-image-fallback");
    image.removeAttribute("srcset");
    image.src = fallbackImage;
  }

  function advanceImageFallback(event) {
    var image = event.currentTarget;
    if (image.dataset.heartlinkFallbackApplied === "true") return;
    var source = parseImageUrl(image.dataset.heartlinkImageSource || image.getAttribute("src") || image.currentSrc);
    var activeSource = parseImageUrl(image.currentSrc);
    if (activeSource && isImageProxy(activeSource)) source = originalFromProxy(activeSource) || source;
    if (!source) {
      setFallbackImage(image);
      return;
    }

    var candidates = fallbackCandidates(source);
    var index = Number(image.dataset.heartlinkImageAttempt || 0);
    var currentSource = image.getAttribute("src");
    while (index < candidates.length && candidates[index] === currentSource) index += 1;
    if (index < candidates.length) {
      image.dataset.heartlinkImageAttempt = String(index + 1);
      image.loading = "eager";
      image.removeAttribute("srcset");
      image.src = candidates[index];
      return;
    }
    setFallbackImage(image);
  }

  function bindImageFallback(image) {
    if (image.dataset.heartlinkFallbackBound === "true") return;
    image.dataset.heartlinkFallbackBound = "true";
    image.addEventListener("error", advanceImageFallback);
  }

  function recoverIfAlreadyBroken(image, rawSource) {
    if (!rawSource || !image.complete || image.naturalWidth > 0 || image.dataset.heartlinkErrorChecked === rawSource) return;
    image.dataset.heartlinkErrorChecked = rawSource;
    global.setTimeout(function () {
      if (image.getAttribute("src") === rawSource && image.complete && image.naturalWidth === 0) {
        advanceImageFallback({ currentTarget: image });
      }
    }, 0);
  }

  function prepareImage(image) {
    prepareLoading(image);
    bindImageFallback(image);

    var rawSource = image.getAttribute("src") || image.currentSrc;
    var parsed = parseImageUrl(rawSource);
    if (!parsed) return;

    if (isImageProxy(parsed)) {
      var proxySource = originalFromProxy(parsed);
      if (proxySource && image.dataset.heartlinkImageSource !== proxySource.href) {
        image.dataset.heartlinkImageSource = proxySource.href;
        image.dataset.heartlinkImageAttempt = parsed.hostname.toLowerCase() === "wsrv.nl" ? "1" : "0";
        image.dataset.heartlinkFallbackApplied = "false";
      }
      image.referrerPolicy = "strict-origin-when-cross-origin";
      return;
    }

    if (image.dataset.heartlinkImageSource !== parsed.href) {
      image.dataset.heartlinkImageSource = parsed.href;
      image.dataset.heartlinkImageAttempt = isLegacyImageSource(parsed) ? "1" : "0";
      image.dataset.heartlinkFallbackApplied = "false";
    }

    image.referrerPolicy = "strict-origin-when-cross-origin";
    if (isLegacyImageSource(parsed)) {
      image.removeAttribute("srcset");
      image.src = primaryProxyUrl(parsed);
    } else {
      recoverIfAlreadyBroken(image, rawSource);
    }
  }

  function proxySrcset(element) {
    var value = element.getAttribute("srcset");
    if (!value) return false;
    var changed = false;
    var rewritten = value.replace(/(https?:\/\/[^\s,]+)(\s+(?:\d+(?:\.\d+)?x|\d+w))?/gi, function (match, rawUrl, descriptor) {
      var source = parseImageUrl(rawUrl);
      if (!source || !isLegacyImageSource(source)) return match;
      changed = true;
      var image = element.tagName === "IMG" ? element : element.parentElement && element.parentElement.querySelector("img");
      if (image) {
        image.dataset.heartlinkImageSource = source.href;
        image.dataset.heartlinkImageAttempt = "1";
        image.dataset.heartlinkFallbackApplied = "false";
        image.referrerPolicy = "strict-origin-when-cross-origin";
      }
      return primaryProxyUrl(source) + (descriptor || "");
    });
    if (changed && rewritten !== value) element.setAttribute("srcset", rewritten);
    return changed;
  }

  function prepareVideo(video) {
    if (!video.hasAttribute("playsinline")) video.setAttribute("playsinline", "");
    if (!video.hasAttribute("webkit-playsinline")) video.setAttribute("webkit-playsinline", "");
    if (video.hasAttribute("poster")) {
      var poster = parseImageUrl(video.getAttribute("poster"));
      if (poster && isLegacyImageSource(poster)) video.setAttribute("poster", wsrvUrl(poster));
    }
  }

  function processElement(element) {
    if (!element || element.nodeType !== 1) return;
    if (element.tagName === "META" && element.name.toLowerCase() === "referrer") removeNoReferrerMetadata();
    if (element.tagName === "IMG") prepareImage(element);
    if (element.tagName === "VIDEO") prepareVideo(element);
    if (element.tagName === "SOURCE") proxySrcset(element);
    if (element.tagName === "IMG" || element.tagName === "SOURCE") proxySrcset(element);
    if (element.querySelectorAll) {
      element.querySelectorAll("img").forEach(prepareImage);
      element.querySelectorAll("video").forEach(prepareVideo);
      element.querySelectorAll("source[srcset], img[srcset]").forEach(proxySrcset);
    }
  }

  global.heartlinkSafeImageUrl = function (value) {
    var raw = String(value || "").trim();
    if (/^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(raw)) return raw;
    var url = parseImageUrl(raw);
    return url ? url.href : "";
  };

  removeNoReferrerMetadata();
  processElement(document.documentElement);

  if (global.MutationObserver && document.documentElement) {
    var observer = new MutationObserver(function (mutations) {
      mutations.forEach(function (mutation) {
        if (mutation.type === "childList") {
          mutation.addedNodes.forEach(processElement);
        } else if (mutation.target.tagName === "META" && mutation.target.name.toLowerCase() === "referrer") {
          removeNoReferrerMetadata();
        } else {
          processElement(mutation.target);
        }
      });
    });
    observer.observe(document.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["src", "srcset", "poster", "name", "content"]
    });
  }
})(window, document);

