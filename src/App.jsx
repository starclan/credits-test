import React, { useState, useEffect } from 'react';
import { User, Lock, Loader2, Plus, Minus, LogOut, Database } from 'lucide-react';

// --- 配置区域 ---

// 设置为 false 以连接真实的 Azure Function
const DEMO_MODE = false; 

// 部署 Azure Function 后，在此处填入你的 Base URL
// 例如: https://my-azure-test-app.azurewebsites.net/api
const AZURE_API_BASE = "https://credits-test-function-htavg3exbydmf6ga.westus-01.azurewebsites.net/api";

// ----------------

// 可复用的输入组件
const InputField = ({ icon: Icon, type, placeholder, value, onChange }) => (
  <div className="relative mb-4 group">
    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-gray-800 transition-colors">
      <Icon size={18} />
    </div>
    <input
      type={type}
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full bg-gray-50 border border-gray-200 text-gray-900 text-sm rounded-md focus:ring-2 focus:ring-gray-200 focus:border-gray-400 block pl-10 p-2.5 outline-none transition-all placeholder-gray-400"
    />
  </div>
);

export default function App() {
  const [view, setView] = useState('login');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [currentUser, setCurrentUser] = useState(null);
  const [isUpdatingPoints, setIsUpdatingPoints] = useState(false);

  // 表单状态
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  // --- API 交互层 (包含模拟逻辑和真实 Azure 调用) ---
  const api = {
    login: async (u, p) => {
      if (DEMO_MODE) {
        // 模拟网络延迟
        await new Promise(r => setTimeout(r, 800));
        const storedUsers = JSON.parse(localStorage.getItem('azure_test_users') || '[]');
        const user = storedUsers.find((user) => user.username === u && user.password === p);
        if (user) return user;
        throw new Error("用户名或密码错误");
      } else {
        // 真实 Azure 调用
        const res = await fetch(`${AZURE_API_BASE}/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: u, password: p })
        });

        let data;
        try {
          data = await res.json();
        } catch {
          data = null;
        }

        if (!res.ok) {
          const msg = data && data.message ? data.message : `登录失败（${res.status}）`;
          throw new Error(msg);
        }

        return data;
      }
    },

    register: async (u, p) => {
      if (DEMO_MODE) {
        await new Promise(r => setTimeout(r, 800));
        const storedUsers = JSON.parse(localStorage.getItem('azure_test_users') || '[]');
        if (storedUsers.find((user) => user.username === u)) {
          throw new Error("用户名已存在");
        }
        const newUser = { id: crypto.randomUUID(), username: u, password: p, points: 0 };
        storedUsers.push(newUser);
        localStorage.setItem('azure_test_users', JSON.stringify(storedUsers));
        return newUser;
      } else {
        // 真实 Azure 调用
        const res = await fetch(`${AZURE_API_BASE}/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: u, password: p })
        });

        let data;
        try {
          data = await res.json();
        } catch {
          data = null;
        }

        if (!res.ok) {
          const msg = data && data.message ? data.message : `注册失败（${res.status}）`;
          throw new Error(msg);
        }

        return data;
      }
    },

    updatePoints: async (userId, delta, username) => {
      if (DEMO_MODE) {
        await new Promise(r => setTimeout(r, 300));
        const storedUsers = JSON.parse(localStorage.getItem('azure_test_users') || '[]');
        const userIndex = storedUsers.findIndex((user) => user.id === userId);
        if (userIndex > -1) {
          storedUsers[userIndex].points += delta;
          localStorage.setItem('azure_test_users', JSON.stringify(storedUsers));
          return storedUsers[userIndex];
        }
        throw new Error("用户未找到");
      } else {
        // 真实 Azure 调用
        const res = await fetch(`${AZURE_API_BASE}/updatePoints`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, delta, username })
        });

        let data;
        try {
          data = await res.json();
        } catch {
          data = null;
        }

        if (!res.ok) {
          const msg = data && data.message ? data.message : `更新失败（${res.status}）`;
          throw new Error(msg);
        }

        return data;
      }
    }
  };

  // --- 事件处理 ---

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const user = await api.login(username, password);
      setCurrentUser(user);
      setView('dashboard');
    } catch (err) {
      console.error('login error:', err);
      setError(err.message || '登录失败，请检查网络');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      await api.register(username, password);
      // 注册成功后自动登录或跳转登录
      const user = await api.login(username, password);
      setCurrentUser(user);
      setView('dashboard');
    } catch (err) {
      console.error('register error:', err);
      setError(err.message || '注册失败，请检查网络');
    } finally {
      setIsLoading(false);
    }
  };

  const changePoints = async (delta) => {
    if (!currentUser || isUpdatingPoints) return;
    setIsUpdatingPoints(true);
    try {
      const updatedUser = await api.updatePoints(currentUser.id, delta, currentUser.username);
      // 以服务端/本地存储的结果为准，避免多次点击导致不一致
      setCurrentUser(updatedUser);
    } catch (err) {
      alert("更新积分失败，请检查网络");
    } finally {
      setIsUpdatingPoints(false);
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setUsername('');
    setPassword('');
    setView('login');
  };

  if (view === 'dashboard' && currentUser) {
    return (
      <div className="min-h-screen bg-white text-gray-900 font-sans flex flex-col items-center pt-20">
        <div className="w-full max-w-2xl px-6">
          {/* Header */}
          <div className="flex justify-between items-center mb-12 pb-4 border-b border-gray-100">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-gray-100 rounded flex items-center justify-center text-xl">
                👋
              </div>
              <div>
                <h1 className="text-xl font-semibold">欢迎回来, {currentUser.username}</h1>
                <p className="text-xs text-gray-500">Azure Knowledge Test Dashboard</p>
              </div>
            </div>
            <button 
              onClick={handleLogout}
              className="text-sm text-gray-500 hover:text-red-600 flex items-center transition-colors px-3 py-1 hover:bg-red-50 rounded"
            >
              <LogOut size={16} className="mr-2" /> 登出
            </button>
          </div>

          {/* Points Card */}
          <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-8 text-center mb-8">
            <h2 className="text-sm uppercase tracking-wider text-gray-400 font-semibold mb-2">我的积分</h2>
            <div className="text-6xl font-bold text-gray-800 mb-8 tracking-tighter">
              {currentUser.points}
            </div>
            
            <div className="flex justify-center space-x-4">
              <button
                onClick={() => changePoints(-1)}
                disabled={isUpdatingPoints}
                className="flex items-center justify-center w-16 h-16 rounded-full bg-gray-50 hover:bg-gray-100 border border-gray-200 text-gray-600 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Minus size={24} />
              </button>
              <button
                onClick={() => changePoints(1)}
                disabled={isUpdatingPoints}
                className="flex items-center justify-center w-16 h-16 rounded-full bg-black hover:bg-gray-800 text-white shadow-lg transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Plus size={24} />
              </button>
            </div>
          </div>

          {/* Footer Info */}
          <div className="text-center text-xs text-gray-400 mt-12 flex items-center justify-center gap-2">
            <Database size={12} />
            <span>Connected to: {DEMO_MODE ? 'Local Storage (Demo)' : 'Azure Cosmos DB'}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F7F5] flex items-center justify-center font-sans p-4">
      <div className="bg-white w-full max-w-sm p-10 rounded-xl shadow-xl border border-gray-200">
        <div className="text-center mb-8">
          <div className="w-12 h-12 bg-black text-white rounded-lg mx-auto flex items-center justify-center text-2xl font-bold mb-4 shadow-md">
            A
          </div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Azure Test App</h1>
          <p className="text-sm text-gray-500 mt-2">
            {view === 'login' ? '请登录以管理您的积分' : '创建新账户'}
          </p>
        </div>

        <form onSubmit={view === 'login' ? handleLogin : handleRegister}>
          <InputField 
            icon={User} 
            type="text" 
            placeholder="用户名" 
            value={username} 
            onChange={setUsername} 
          />
          <InputField 
            icon={Lock} 
            type="password" 
            placeholder="密码" 
            value={password} 
            onChange={setPassword} 
          />

          {error && (
            <div className="mb-4 p-2 bg-red-50 text-red-600 text-xs rounded border border-red-100">
              {error}
            </div>
          )}

          <button
            disabled={isLoading || !username || !password}
            className="w-full bg-black hover:bg-gray-800 text-white font-medium py-2.5 rounded-md transition-all flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? (
              <Loader2 className="animate-spin mr-2" size={18} />
            ) : (
              view === 'login' ? '继续' : '注册账户'
            )}
          </button>
        </form>

        <div className="mt-6 text-center">
          <button
            onClick={() => {
              setView(view === 'login' ? 'register' : 'login');
              setError('');
              setUsername('');
              setPassword('');
            }}
            className="text-xs text-gray-500 hover:text-gray-800 underline underline-offset-2"
          >
            {view === 'login' ? '没有账户？创建一个' : '已有账户？去登录'}
          </button>
        </div>
        
        {DEMO_MODE && (
          <div className="mt-8 pt-4 border-t border-gray-100 text-center">
            <span className="inline-block px-2 py-1 bg-yellow-50 text-yellow-700 text-[10px] font-medium rounded border border-yellow-100">
              演示模式：数据保存在本地浏览器
            </span>
          </div>
        )}
      </div>
    </div>
  );
}