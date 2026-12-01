"use client";
import { toast } from "@/lib/toast";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
export default function Login() {
  const router = useRouter();
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    try {
      const data = await api<{ accessToken: string; user: { role: string } }>(
        "/auth/login",
        {
          method: "POST",
          body: JSON.stringify({
            email: form.get("email"),
            password: form.get("password"),
          }),
        },
      );
      if (data.user.role === "READER") throw new Error("न्युजरुम पहुँच अनुमति छैन");
      localStorage.setItem("sutradhaar_admin_token", data.accessToken);
      router.push("/");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "लगइन भएन");
    }
  };
  return (
    <main className="admin-login">
      <section>
        <div className="admin-logo login-logo">
          <div className="logo-dot" />
          <div>
            <strong>सूत्रधार</strong>
            <span>NEWSROOM</span>
          </div>
        </div>
        <h1>न्युजरुममा स्वागत छ</h1>
        <p>सम्पादकीय व्यवस्थापन प्रणालीमा लगइन गर्नुहोस्।</p>
        <form onSubmit={submit}>
          <label>
            इमेल ठेगाना
            <input
              type="email"
              name="email"
              required
              defaultValue="admin@sutradhaarnews.com"
            />
          </label>
          <label>
            पासवर्ड
            <input type="password" name="password" required />
          </label>
          <button type="submit">सुरक्षित लगइन</button>
        </form>
      </section>
    </main>
  );
}
