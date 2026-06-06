"use client";

import { Component, ReactNode } from "react";
import { trackEvent } from "@/lib/observability/telemetry";

export class AppErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    trackEvent({
      type: "runtime_error",
      message: error.message,
      stack: error.stack,
      timestamp: new Date().toISOString()
    });
  }

  render() {
    if (this.state.hasError) {
      return <main style={{ padding: 24 }}>Unexpected UI error. Check telemetry panel.</main>;
    }
    return this.props.children;
  }
}
