import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { useRole } from "@/contexts/RoleContext";
import { useAuth } from "@/contexts/AuthContext";
import { ArrowRight, Package, Factory, BarChart3, Shield } from "lucide-react";
import heroImage from "@/assets/hero-cosmetics.jpg";
import abstractBeauty from "@/assets/abstract-beauty.jpg";
import logo from "@/assets/logo.png";

export default function Home() {
  const navigate = useNavigate();
  const { role } = useRole();
  const { user } = useAuth();

  const handleGetStarted = () => {
    if (!user) {
      navigate("/login");
      return;
    }
    
    if (role === "customer") {
      navigate("/dashboard");
    } else if (role === "pm") {
      navigate("/dashbaord");
    } else {
      navigate("/dashboard");
    }
  };

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="relative h-80 sm:h-[500px] lg:h-[600px] flex items-center justify-center overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${heroImage})` }}
        >
          <div className="absolute inset-0 bg-gradient-hero" />
        </div>
        
        <div className="relative z-10 container px-3 sm:px-4 text-center text-white py-4 sm:py-0">
          <img src={logo} alt="PurOlea Logo" className="h-24 sm:h-32 md:h-48 mx-auto mb-4 sm:mb-6 md:mb-8" />
          <h1 className="text-2xl sm:text-4xl md:text-5xl lg:text-6xl font-bold mb-2 sm:mb-6 leading-tight">
            Welcome to PurOlea Portal
          </h1>
          <p className="text-xs sm:text-lg md:text-xl lg:text-2xl mb-4 sm:mb-8 max-w-2xl mx-auto opacity-95 leading-snug">
            Your complete cosmetic production management solution. Track orders, manage inventory, and streamline production with transparency.
          </p>
          {user ? (
            <Button
              size="lg"
              onClick={handleGetStarted}
              className="bg-white text-primary hover:bg-white/90 gap-2 text-xs sm:text-base md:text-lg px-3 sm:px-6 md:px-8 py-2 sm:py-5 md:py-6 shadow-glow w-full sm:w-auto"
            >
              Go to Dashboard
              <ArrowRight className="h-3 sm:h-5 w-3 sm:w-5" />
            </Button>
          ) : (
            <div className="flex gap-2 sm:gap-4 justify-center flex-wrap px-1">
              <Button
                size="lg"
                onClick={() => navigate("/login")}
                className="bg-white text-primary hover:bg-white/90 gap-1 sm:gap-2 text-xs sm:text-base md:text-lg px-3 sm:px-6 md:px-8 py-2 sm:py-5 md:py-6 shadow-glow w-full sm:w-auto"
              >
                Get Started
                <ArrowRight className="h-3 sm:h-5 w-3 sm:w-5" />
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* Features Section */}
      <section className="py-8 sm:py-16 md:py-20 bg-muted/30">
        <div className="container px-3 sm:px-4">
          <div className="text-center mb-6 sm:mb-12 md:mb-16">
            <h2 className="text-xl sm:text-3xl md:text-4xl font-bold mb-2 sm:mb-4 leading-tight">
              Complete Production Visibility
            </h2>
            <p className="text-xs sm:text-base md:text-lg text-muted-foreground max-w-2xl mx-auto">
              Everything you need to manage cosmetic production from order to delivery
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6 md:gap-8">
            {[
              {
                icon: Package,
                title: "Order Tracking",
                description: "Real-time visibility into order status, production progress, and delivery timelines",
              },
              {
                icon: Factory,
                title: "Production Management",
                description: "Generate SOPs, schedule production, and keep teams aligned with cGMP compliance",
              },
              {
                icon: BarChart3,
                title: "Inventory Control",
                description: "Track components, flag missing items, and prevent production delays",
              },
              {
                icon: Shield,
                title: "Quality Assurance",
                description: "Integrated with Notion GMP Hub for compliance and quality standards",
              },
            ].map((feature, idx) => (
              <div
                key={idx}
                className="bg-card p-3 sm:p-5 md:p-6 rounded-lg border shadow-sm hover:shadow-md transition-all"
              >
                <div className="h-8 w-8 sm:h-12 sm:w-12 rounded-lg bg-gradient-primary flex items-center justify-center mb-2 sm:mb-4">
                  <feature.icon className="h-4 sm:h-6 w-4 sm:w-6 text-white" />
                </div>
                <h3 className="text-sm sm:text-xl font-semibold mb-1 sm:mb-2 leading-tight">{feature.title}</h3>
                <p className="text-xs sm:text-base text-muted-foreground leading-snug">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="py-8 sm:py-16 md:py-20 relative overflow-hidden">
        <div
          className="absolute right-0 top-0 w-1/2 h-full opacity-5 sm:opacity-10 bg-cover bg-center hidden sm:block"
          style={{ backgroundImage: `url(${abstractBeauty})` }}
        />
        
        <div className="container px-3 sm:px-4 relative z-10">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-10 lg:gap-12 items-center">
            <div>
              <h2 className="text-xl sm:text-3xl md:text-4xl font-bold mb-3 sm:mb-6 leading-tight">
                Built for Transparency & Efficiency
              </h2>
              <div className="space-y-2 sm:space-y-4">
                {[
                  "Reduce repetitive support inquiries with self-service tracking",
                  "Build customer trust with real-time production visibility",
                  "Prevent delays with proactive inventory management",
                  "Automated invoicing and status updates",
                  "Seamless QuickBooks integration",
                ].map((benefit, idx) => (
                  <div key={idx} className="flex items-start gap-2 sm:gap-3">
                    <div className="h-4 w-4 sm:h-6 sm:w-6 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <div className="h-1 sm:h-2 w-1 sm:w-2 rounded-full bg-primary" />
                    </div>
                    <p className="text-xs sm:text-base md:text-lg leading-tight sm:leading-relaxed">{benefit}</p>
                  </div>
                ))}
              </div>
            </div>
            
            <div className="bg-gradient-secondary rounded-lg sm:rounded-2xl p-4 sm:p-6 md:p-8 shadow-lg mt-6 md:mt-0">
              <h3 className="text-lg sm:text-2xl font-bold mb-3 sm:mb-6">Role-Based Access</h3>
              <div className="space-y-2 sm:space-y-4">
                <div className="bg-white/50 backdrop-blur rounded-lg p-2.5 sm:p-4">
                  <h4 className="font-semibold text-xs sm:text-base mb-0.5 sm:mb-2">Customers</h4>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-tight sm:leading-normal">
                    Track orders, view timelines, and stay informed about production status
                  </p>
                </div>
                <div className="bg-white/50 backdrop-blur rounded-lg p-2.5 sm:p-4">
                  <h4 className="font-semibold text-xs sm:text-base mb-0.5 sm:mb-2">Production Managers</h4>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-tight sm:leading-normal">
                    Manage production schedules, inventory, and generate SOPs
                  </p>
                </div>
                <div className="bg-white/50 backdrop-blur rounded-lg p-2.5 sm:p-4">
                  <h4 className="font-semibold text-xs sm:text-base mb-0.5 sm:mb-2">Administrators</h4>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-tight sm:leading-normal">
                    Full system access, analytics, user management, and settings
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-8 sm:py-16 md:py-20 bg-gradient-primary text-white">
        <div className="container px-3 sm:px-4 text-center">
          <h2 className="text-xl sm:text-3xl md:text-4xl font-bold mb-2 sm:mb-6 leading-tight">
            Ready to Transform Your Production?
          </h2>
          <p className="text-xs sm:text-lg md:text-xl mb-4 sm:mb-8 max-w-2xl mx-auto opacity-95 leading-snug">
            Join PurOlea Portal and experience seamless cosmetic production management
          </p>
          <Button
            size="lg"
            onClick={handleGetStarted}
            className="bg-white text-primary hover:bg-white/90 gap-1 sm:gap-2 text-xs sm:text-base md:text-lg px-3 sm:px-6 md:px-8 py-2 sm:py-5 md:py-6 w-full sm:w-auto"
          >
            Access Your Dashboard
            <ArrowRight className="h-3 sm:h-5 w-3 sm:w-5" />
          </Button>
        </div>
      </section>
    </div>
  );
}
