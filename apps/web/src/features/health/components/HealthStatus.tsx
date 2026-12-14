import { useEffect, useState } from "react";
import { getHealth } from "../health.api";

export function HealthStatus() {
  const [message, setMessage] = useState("Checking API...");

  useEffect(() => {
    let active = true;

    getHealth()
      .then(({ status }) => {
        if (active) {
          setMessage(`API: ${status}`);
        }
      })
      .catch(() => {
        if (active) {
          setMessage("API unavailable");
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return <p role="status">{message}</p>;
}
