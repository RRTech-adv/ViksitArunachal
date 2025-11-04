import { MessageSquare, Home, LogOut, User, LayoutDashboard, History as HistoryIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import apLogo from "@/assets/ap-logo.png";

interface NavbarProps {
  onChatClick: () => void;
  onSelectView?: (view: "overview" | "chat" | "history") => void;
  showViewControls?: boolean;
  activeView?: "overview" | "chat" | "history";
}

const Navbar = ({ onChatClick, onSelectView, showViewControls = false, activeView }: NavbarProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { username, logout } = useAuth();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const isActive = (v: "overview" | "chat" | "history") => activeView === v;

  return (
    <nav className="gradient-government border-b border-secondary/20 shadow-card sticky top-0 z-50">
      <div className="w-full px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo and Title - Clickable to go to dashboard */}
          <div 
            className="flex items-center space-x-4 cursor-pointer hover:opacity-90 transition-opacity"
            onClick={() => navigate('/dashboard')}
          >
            <img src={apLogo} alt="AP Government" className="h-10 w-10" />
            <div className="flex flex-col">
              <h1 className="text-lg font-semibold text-primary-foreground leading-tight">
                Development Dashboard
              </h1>
              <p className="text-xs text-primary-foreground/90">
                Government of Arunachal Pradesh
              </p>
            </div>
          </div>

          {/* Navigation Buttons */}
          <div className="flex items-center space-x-2">
            {showViewControls && (
              <>
                <Button 
                  variant={isActive("overview") ? "accent" : "ghost"}
                  size="sm"
                  className={`gap-2 ${isActive("overview") ? "text-accent-foreground" : "text-primary-foreground hover:bg-white/15"}`}
                  onClick={() => onSelectView && onSelectView("overview")}
                  title="Overview"
                >
                  <LayoutDashboard className="h-4 w-4" /> Overview
                </Button>
                <Button 
                  variant={isActive("chat") ? "accent" : "ghost"}
                  size="sm"
                  className={`gap-2 ${isActive("chat") ? "text-accent-foreground" : "text-primary-foreground hover:bg-white/15"}`}
                  onClick={() => onSelectView && onSelectView("chat")}
                  title="Chat"
                >
                  <MessageSquare className="h-4 w-4" /> Chat
                </Button>
                <Button 
                  variant={isActive("history") ? "accent" : "ghost"}
                  size="sm"
                  className={`gap-2 ${isActive("history") ? "text-accent-foreground" : "text-primary-foreground hover:bg-white/15"}`}
                  onClick={() => onSelectView && onSelectView("history")}
                  title="History"
                >
                  <HistoryIcon className="h-4 w-4" /> History
                </Button>
              </>
            )}
            {username && (
              <>
                <div className="flex items-center space-x-2 px-3 py-1 rounded-md bg-white/15">
                  <User className="h-4 w-4 text-primary-foreground" />
                  <span className="text-sm text-primary-foreground">{username}</span>
                </div>
                <Button 
                  variant="ghost" 
                  size="icon"
                  onClick={handleLogout}
                  title="Logout"
                  className="text-primary-foreground hover:bg-white/15"
                >
                  <LogOut className="h-5 w-5" />
                  <span className="sr-only">Logout</span>
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
      <div className="h-[3px] w-full bg-secondary"></div>
    </nav>
  );
};

export default Navbar;
