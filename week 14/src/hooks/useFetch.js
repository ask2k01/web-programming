(function installUseFetch(global) {
  const { useEffect, useState } = global.React;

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

      const controller = new AbortController();
      let isActive = true;

      async function load() {
        setLoading(true);
        setError("");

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
            const message = result && result.message ? result.message : `HTTP ${response.status}`;
            throw new Error(message);
          }

          if (isActive) setData(result);
        } catch (requestError) {
          if (requestError.name !== "AbortError" && isActive) {
            setError(requestError.message || "The request failed.");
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
