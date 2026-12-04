(function installUseFetch(global) {
  const { useEffect, useState } = global.React;
  const CACHE_PREFIX = "week14-github-api:";
  const CACHE_TTL = 30 * 60 * 1000;

  function readCache(url) {
    try {
      const saved = global.localStorage.getItem(`${CACHE_PREFIX}${url}`);
      if (!saved) return null;

      const cached = JSON.parse(saved);
      return cached && typeof cached.savedAt === "number" && "data" in cached
        ? cached
        : null;
    } catch (error) {
      global.console.warn("Unable to read the GitHub response cache.", error);
      return null;
    }
  }

  function writeCache(url, data) {
    try {
      global.localStorage.setItem(`${CACHE_PREFIX}${url}`, JSON.stringify({
        savedAt: Date.now(),
        data
      }));
    } catch (error) {
      global.console.warn("Unable to save the GitHub response cache.", error);
    }
  }

  global.useFetch = function useFetch(url) {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(Boolean(url));
    const [error, setError] = useState("");
    const [requestNumber, setRequestNumber] = useState(0);

    useEffect(() => {
      if (!url) {
        setData(null);
        setError("");
        setLoading(false);
        return undefined;
      }

      const cached = readCache(url);
      if (cached) setData(cached.data);
      if (cached && Date.now() - cached.savedAt < CACHE_TTL && requestNumber === 0) {
        setError("");
        setLoading(false);
        return undefined;
      }

      const controller = new AbortController();
      let isActive = true;

      async function load() {
        setLoading(true);
        setError("");
        if (!cached) setData(null);

        try {
          const response = await fetch(url, {
            headers: { Accept: "application/vnd.github+json" },
            signal: controller.signal
          });
          const contentType = response.headers.get("content-type") || "";
          const result = contentType.includes("application/json")
            ? await response.json()
            : await response.text();

          if (!response.ok) {
            let message = result && result.message ? result.message : `HTTP ${response.status}`;
            if (response.status === 403 && response.headers.get("x-ratelimit-remaining") === "0") {
              const resetAt = Number(response.headers.get("x-ratelimit-reset"));
              const resetTime = resetAt
                ? new Date(resetAt * 1000).toLocaleTimeString()
                : "";
              message = `GitHub API rate limit exceeded.${resetTime ? ` Try again after ${resetTime}.` : ""}`;
            }
            throw new Error(message);
          }

          if (isActive) {
            writeCache(url, result);
            setData(result);
          }
        } catch (requestError) {
          if (requestError.name !== "AbortError" && isActive) {
            const fallbackNote = cached ? " Showing your last saved data." : "";
            setError(`${requestError.message || "The request failed."}${fallbackNote}`);
          }
        } finally {
          if (isActive) setLoading(false);
        }
      }

      load();
      return () => {
        isActive = false;
        controller.abort();
      };
    }, [url, requestNumber]);

    return {
      data,
      loading,
      error,
      refetch: () => setRequestNumber(number => number + 1)
    };
  };
})(window);
