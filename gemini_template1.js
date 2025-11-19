import React, { useState, useEffect } from 'react';
import { User, LogOut, Plus, Minus, Database, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';

// ==========================================
// 配置区域 (当你部署到Azure后，修改这里)
// ==========================================
const CONFIG = {
  // 设置为 false 以启用真实的 Azure API 调用
  USE_MOCK_AZURE: true, 
  // 你的 Azure Function 基础 URL (例如: https://my-function-app.azurewebsites.net/api)
  AZURE_API_BASE_URL: "", 
  // 如果使用了 Function Key 验证
  AZURE_FUNCTION_KEY: "" 
};

// ==========================================
// 模拟后端服务 (用于演示和测试 UI)
// ==========================================
const MockAzureService = {
  login: async () => {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          id: "google_123456",
          name: "Azure Explorer",
          email: "demo@example.com",
          avatar: "https://ui-avatars.com/api/?name=Azure+Explorer&background=random"
        });
      }, 800);
    });
  },
  getPoints: async (userId) => {
    return new Promise((resolve) => {
      setTimeout(() => {
        // 模拟从数据库读取
        const stored = localStorage.getItem(`azure_points_${userId}`);
        resolve(stored ? parseInt(stored) : 100);
      }, 500);
    });
  },
  updatePoints: async (userId, delta) => {
    return new Promise((resolve) => {
      setTimeout(() => {
        const current = parseInt(localStorage.getItem(`azure_points_${userId}`) || "100");
        const newValue = current + delta;
        localStorage.setItem(`azure_points_${userId}`, newValue.toString());
        resolve(newValue);
      }, 300); // 模拟网络延迟
    });
  }
};

// ==========================================
// 真实 Azure 服务连接层
// ==========================================
const AzureService = {
  login: async () => {
    // 在实际 Azure Static Web Apps 中，通常通过 /.auth/login/google 路由处理
    // 这里为了测试，我们只返回模拟用户，实际应获取 /.auth/me
    return MockAzureService.login();
  },
  getPoints: async (userId) => {
    try {
      const response = await fetch(`${CONFIG.AZURE_API_BASE_URL}/GetPoints?userId=${userId}`, {
        method: 'GET',
        headers: { 'x-functions-key': CONFIG.AZURE_FUNCTION_KEY }
      });
      if (!response.ok) throw new Error('Network response was not ok');
      const data = await response.json();
      return data.points;
    } catch (error) {
      console.error("Azure Fetch Error:", error);
      throw error;
    }
  },
  updatePoints: async (userId, delta) => {
    try {
      const response = await fetch(`${CONFIG.AZURE_API_BASE_URL}/UpdatePoints`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-functions-key': CONFIG.AZURE_FUNCTION_KEY
        },
        body: JSON.stringify({ userId, delta })
      });
      const data = await response.json();
      return data.newPoints;
    } catch (error) {
      console.error("Azure Update Error:", error);
      throw error;
    }
  }
};

// 根据配置决定使用哪个服务
const Service = CONFIG.USE_MOCK_AZURE ? MockAzureService : AzureService;

// ==========================================
// UI 组件
// ==========================================

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [points, setPoints] = useState(0);
  const [syncStatus, setSyncStatus] = useState('idle'); // idle, syncing, saved, error

  // 初始化检查登录状态
  useEffect(() => {
    const storedUser = localStorage.getItem('app_user');
    if (storedUser) {
      const parsedUser = JSON.parse(storedUser);
      setUser(parsedUser);
      fetchPoints(parsedUser.id);
    }
  }, []);

  const fetchPoints = async (userId) => {
    setSyncStatus('syncing');
    try {
      const p = await Service.getPoints(userId);
      setPoints(p);
      setSyncStatus('idle');
    } catch (e) {
      setSyncStatus('error');
    }
  };

  const handleLogin = async () => {
    setLoading(true);
    try {
      const userData = await Service.login();
      setUser(userData);
      localStorage.setItem('app_user', JSON.stringify(userData));
      await fetchPoints(userData.id);
    } catch (error) {
      alert("登录失败");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('app_user');
    setUser(null);
    setPoints(0);
  };

  const handlePointsChange = async (delta) => {
    // 乐观 UI 更新 (Optimistic UI Update)
    const previousPoints = points;
    setPoints(prev => prev + delta);
    setSyncStatus('syncing');

    try {
      const newTotal = await Service.updatePoints(user.id, delta);
      // 确保与服务器最终数据一致
      setPoints(newTotal); 
      setSyncStatus('saved');
      setTimeout(() => setSyncStatus('idle'), 2000);
    } catch (error) {
      // 回滚
      setPoints(previousPoints);
      setSyncStatus('error');
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F7F7F5] text-[#37352F] font-sans p-4">
        <div className="max-w-md w-full bg-white rounded-xl shadow-sm border border-[#E9E9E7] p-12 flex flex-col items-center text-center">
          <div className="w-16 h-16 bg-[#F7F7F5] rounded-full flex items-center justify-center mb-6">
            <Database className="w-8 h-8 text-[#37352F]" />
          </div>
          <h1 className="text-2xl font-semibold mb-2 tracking-tight">Azure Knowledge Check</h1>
          <p className="text-[#787774] mb-8 text-sm">
            登录以同步你的积分数据到 Azure Cloud
          </p>
          
          <button 
            onClick={handleLogin}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 bg-white hover:bg-[#F0F0F0] border border-[#D4D4D3] text-[#37352F] px-4 py-3 rounded-md transition-colors duration-200 shadow-sm"
          >
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <>
                <img src="https://www.svgrepo.com/show/475656/google-color.svg" className="w-5 h-5" alt="Google" />
                <span className="font-medium">使用 Google 账号继续</span>
              </>
            )}
          </button>
          
          <div className="mt-6 text-xs text-[#9B9A97]">
            {CONFIG.USE_MOCK_AZURE ? (
              <span className="flex items-center justify-center gap-1">
                <span className="w-2 h-2 bg-orange-400 rounded-full"></span>
                当前为演示模式 (本地存储)
              </span>
            ) : (
               <span className="flex items-center justify-center gap-1">
                <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
                已连接至 Azure Function
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-[#37352F] font-sans">
      {/* Navigation Bar */}
      <nav className="h-12 border-b border-[#E9E9E7] flex items-center justify-between px-4 fixed w-full bg-white/80 backdrop-blur-sm z-10">
        <div className="flex items-center gap-2 text-sm">
          <span className="font-medium truncate">Azure Knowledge Workspace</span>
          <span className="text-[#9B9A97]">/</span>
          <span className="truncate">Points Tracker</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-sm text-[#37352F]">
             <img src={user.avatar} alt="avatar" className="w-5 h-5 rounded-full" />
             <span className="hidden sm:inline">{user.name}</span>
          </div>
          <button 
            onClick={handleLogout}
            className="p-1 hover:bg-[#EFEDED] rounded text-[#787774] transition-colors"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </nav>

      {/* Main Content */}
      <main className="pt-24 px-4 max-w-3xl mx-auto">
        
        {/* Header Section */}
        <div className="group relative mb-12">
          <div className="text-6xl mb-6">☁️</div>
          <h1 className="text-4xl font-bold mb-4 tracking-tight">我的 Azure 积分</h1>
          <p className="text-lg text-[#37352F] border-b border-[#E9E9E7] pb-8">
             这里展示了你通过测试获得的知识积分。数据安全地存储在 {CONFIG.USE_MOCK_AZURE ? "本地模拟器" : "Azure Cosmos DB"} 中。
          </p>
        </div>

        {/* Dashboard Widgets */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* Points Display Card */}
          <div className="p-6 rounded-lg border border-[#E9E9E7] shadow-[0_2px_4px_rgba(0,0,0,0.02)] hover:bg-[#FBFAF9] transition-colors">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium text-[#787774] uppercase tracking-wide">Current Score</h3>
              {syncStatus === 'syncing' && <Loader2 className="w-4 h-4 animate-spin text-[#9B9A97]" />}
              {syncStatus === 'saved' && <CheckCircle className="w-4 h-4 text-green-600" />}
              {syncStatus === 'error' && <AlertCircle className="w-4 h-4 text-red-500" />}
            </div>
            <div className="text-6xl font-bold tracking-tighter text-[#37352F] mb-4">
              {points}
            </div>
             <div className="text-xs text-[#9B9A97] flex items-center gap-1">
                <Database className="w-3 h-3" />
                Database status: {syncStatus === 'error' ? 'Connection Failed' : 'Active'}
            </div>
          </div>

          {/* Actions Card */}
          <div className="p-6 rounded-lg border border-[#E9E9E7] shadow-[0_2px_4px_rgba(0,0,0,0.02)] flex flex-col justify-center gap-4">
            <button
              onClick={() => handlePointsChange(10)}
              disabled={syncStatus === 'syncing'}
              className="flex items-center justify-center gap-2 w-full py-3 rounded bg-[#2383E2] hover:bg-[#1A73C9] text-white font-medium transition-all active:scale-95 shadow-sm"
            >
              <Plus className="w-5 h-5" />
              增加积分 (+10)
            </button>
            
            <button
              onClick={() => handlePointsChange(-10)}
              disabled={syncStatus === 'syncing'}
              className="flex items-center justify-center gap-2 w-full py-3 rounded bg-white hover:bg-[#EFEDED] border border-[#D4D4D3] text-[#37352F] transition-all active:scale-95 shadow-sm"
            >
              <Minus className="w-5 h-5" />
              减少积分 (-10)
            </button>
          </div>

        </div>

        {/* Technical Info (Footer) */}
        <div className="mt-16 pt-8 border-t border-[#E9E9E7] text-[#9B9A97] text-sm font-mono">
          <p className="mb-2">Backend Architecture:</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>Host: Azure Static Web Apps</li>
            <li>API: Azure Functions (Node.js v18 LTS)</li>
            <li>Database: Azure Cosmos DB (SQL API)</li>
            <li>Auth: Azure App Service Authentication (Google Provider)</li>
          </ul>
        </div>

      </main>
    </div>
  );
}