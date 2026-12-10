import React, { useState } from 'react';
import { Layers, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(username, password);
      } else {
        await register(username, email, password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F0F4F9] flex items-center justify-center p-4">
      <div className="w-full max-w-4xl bg-white rounded-[28px] shadow-sm border border-slate-200/90 overflow-hidden grid md:grid-cols-2">
        {/* Left branding panel */}
        <div className="bg-[#F8FAFD] border-b md:border-b-0 md:border-r border-slate-200/80 p-8 md:p-10 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 text-xl font-semibold text-slate-900">
              <div className="p-2.5 bg-[#1A73E8] text-white rounded-2xl">
                <Layers className="w-6 h-6" />
              </div>
              <span>MemFlow 忆流</span>
            </div>
            <p className="mt-6 text-slate-600 text-sm leading-relaxed">
              简洁高效的知识记忆卡片系统。结合树状嵌套卡组、自定义复习间隔与 AI 制卡助手，让学习与复习保持清晰节奏。
            </p>
          </div>

          <div className="mt-8 space-y-3 text-sm text-slate-700">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#1A73E8] shrink-0" />
              <span>AI 浮窗多轮对话制卡，勾选即导入</span>
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#1A73E8] shrink-0" />
              <span>学习 / 复习独立队列，支持多种排序策略</span>
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#1A73E8] shrink-0" />
              <span>完全自定义的固定复习时间选项</span>
            </div>
          </div>
        </div>

        {/* Right form panel */}
        <div className="p-8 md:p-10">
          <div className="flex gap-2 p-1 bg-[#F0F4F9] rounded-full mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 py-2 text-sm font-medium rounded-full transition ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              登录
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 py-2 text-sm font-medium rounded-full transition ${
                mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              注册账号
            </button>
          </div>

          <h2 className="text-2xl font-semibold text-slate-900 mb-1">
            {mode === 'login' ? '欢迎回来' : '创建账号'}
          </h2>
          <p className="text-sm text-slate-500 mb-6">
            {mode === 'login' ? '使用账号或邮箱登录 MemFlow' : '注册后即可创建卡组并使用 AI 制卡助手'}
          </p>

          {error && (
            <div className="mb-4 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                {mode === 'login' ? '用户名 / 邮箱' : '用户名'}
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={mode === 'login' ? '输入用户名或邮箱' : '2-64 位字符'}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#1A73E8] focus:border-transparent"
              />
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">邮箱</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#1A73E8] focus:border-transparent"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">密码</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="至少 6 位密码"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#1A73E8] focus:border-transparent"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 bg-[#1A73E8] hover:bg-[#1765CC] disabled:opacity-60 text-white font-medium rounded-full text-sm flex items-center justify-center gap-2 transition"
            >
              <span>{submitting ? '处理中...' : mode === 'login' ? '立即登录' : '注册并进入'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
