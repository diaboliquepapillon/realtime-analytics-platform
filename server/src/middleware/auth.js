export function bearerAuth({ apiToken }) {
  return function authMiddleware(req, res, next) {
    const hdr = req.headers.authorization || "";
    const [scheme, token] = hdr.split(" ");
    if (scheme !== "Bearer" || !token || token !== apiToken) {
      return res.status(401).json({
        error: "unauthorized",
        message: "Missing or invalid Bearer token",
      });
    }
    return next();
  };
}

export function parseBearerFromWsUrl(url) {
  try {
    const u = new URL(url, "http://localhost");
    return u.searchParams.get("token") || "";
  } catch {
    return "";
  }
}
