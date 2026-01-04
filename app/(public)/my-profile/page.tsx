
"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { toast } from "sonner";
import { 
  Loader2, 
  MapPin, 
  Mail, 
  Phone, 
  Save, 
  Edit, 
  Camera, 
  Briefcase, 
  Facebook, 
  Calendar,
  Download,
  Gift,
  Trophy,
  Heart,
  BadgeCheck,
  User
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";

const profileSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email(),
  mobileNo: z.string().min(10, "Mobile number must be at least 10 digits"),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export default function ProfilePage() {
  const { data: session, status, update } = useSession();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [stats, setStats] = useState({
    totalImpact: 0,
    donationCount: 0,
    campaignsSupported: 0
  });

  // Initialize form
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      mobileNo: "",
    },
  });

  // Fetch user data
  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/auth/login");
      return;
    }

    if (status === "authenticated") {
      const fetchProfile = async () => {
        try {
          const response = await fetch("/api/user/profile");
          if (!response.ok) throw new Error("Failed to fetch profile");
          
          const data = await response.json();
          const user = data.user;
          
          form.reset({
            firstName: user.first_name || "",
            lastName: user.last_name || "",
            email: user.email || "",
            mobileNo: user.mobile_no || "",
          });

          if (data.stats) {
            setStats(data.stats);
          }
        } catch (error) {
          toast.error("Failed to load profile data");
          console.error(error);
        } finally {
          setIsLoading(false);
        }
      };

      fetchProfile();
    }
  }, [status, router, form]);

  const onSubmit = async (data: ProfileFormValues) => {
    setIsSaving(true);
    try {
        const response = await fetch("/api/user/profile", {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                firstName: data.firstName,
                lastName: data.lastName,
                mobileNo: data.mobileNo,
                // Email is excluded intentionally
            }),
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || "Failed to update profile");
        }

        toast.success("Profile updated successfully");
        await update(); 
        
    } catch (error: any) {
        toast.error(error.message || "Something went wrong");
    } finally {
        setIsSaving(false);
    }
  };

  if (status === "loading" || isLoading) {
    return (
      <div className="flex justify-center items-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-green-600" />
      </div>
    );
  }

  const fullName = `${form.watch("firstName")} ${form.watch("lastName")}` || session?.user?.name || "User";

  return (
    <div className="bg-[#F8F9FA] dark:bg-[#202124] min-h-screen transition-colors duration-200 font-sans">
      <main className="max-w-7xl mx-auto px-6 py-10">
        <section className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-12">
          <div>
            <h1 className="font-display text-4xl font-normal mb-2 text-gray-800 dark:text-gray-100">
              Welcome, {fullName}
            </h1>
            <p className="text-gray-500 dark:text-gray-400 text-lg">Here is your impact summary</p>
          </div>
          <div className="bg-[#E6F4EA] dark:bg-[#1b3a26] p-6 rounded-3xl flex items-center gap-5 shadow-sm min-w-[300px]">
            <div className="w-12 h-12 bg-white dark:bg-[#0f2516] rounded-full flex items-center justify-center text-green-600 shadow-sm">
              <Gift className="w-6 h-6 fill-current" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-300">Total Impact</p>
              <p className="font-display text-3xl font-bold text-green-600">₹{stats.totalImpact.toLocaleString()}</p>
              <div className="flex gap-3 mt-2 text-xs text-gray-500">
                <span>{stats.donationCount} Donations</span>
                <span>•</span>
                <span>{stats.campaignsSupported} Campaigns</span>
              </div>
            </div>
          </div>
        </section>

        <section className="bg-white dark:bg-[#303134] rounded-3xl p-6 md:p-8 mb-10 border border-[#E0E3E7] dark:border-[#3C4043] shadow-md hover:shadow-lg transition-all">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="bg-blue-50 dark:bg-blue-900/30 p-2 rounded-full text-blue-600 dark:text-blue-400">
                <BadgeCheck className="w-5 h-5" />
              </div>
              <h2 className="text-xl font-display font-medium text-gray-800 dark:text-gray-100">Personal Information</h2>
            </div>
            {/* <button className="text-sm font-medium text-green-600 hover:text-green-700 transition-colors">
              View Public Profile
            </button> */}
          </div>
          
          <form onSubmit={form.handleSubmit(onSubmit)} className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-gray-600 dark:text-gray-300 ml-1" htmlFor="firstName">First Name</label>
              <div className="relative group">
                <input 
                  className="w-full bg-[#F8F9FA] dark:bg-[#202124] border border-[#E0E3E7] dark:border-[#3C4043] text-gray-900 dark:text-white text-sm font-medium rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-green-600/50 focus:border-green-600 transition-all placeholder-gray-400 group-hover:border-gray-400 dark:group-hover:border-gray-500" 
                  id="firstName" 
                  {...form.register("firstName")}
                  type="text" 
                  placeholder="First Name"
                />
                 {form.formState.errors.firstName && (
                    <p className="text-red-500 text-xs mt-1 ml-1">{form.formState.errors.firstName.message}</p>
                 )}
              </div>
            </div>
            
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-gray-600 dark:text-gray-300 ml-1" htmlFor="lastName">Last Name</label>
              <div className="relative group">
                <input 
                  className="w-full bg-[#F8F9FA] dark:bg-[#202124] border border-[#E0E3E7] dark:border-[#3C4043] text-gray-900 dark:text-white text-sm font-medium rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-green-600/50 focus:border-green-600 transition-all placeholder-gray-400 group-hover:border-gray-400 dark:group-hover:border-gray-500" 
                  id="lastName" 
                  {...form.register("lastName")}
                  type="text" 
                  placeholder="Last Name"
                />
                {form.formState.errors.lastName && (
                    <p className="text-red-500 text-xs mt-1 ml-1">{form.formState.errors.lastName.message}</p>
                 )}
              </div>
            </div>
            
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-gray-600 dark:text-gray-300 ml-1" htmlFor="phone">Phone Number</label>
              <div className="relative group">
                <input 
                  className="w-full bg-[#F8F9FA] dark:bg-[#202124] border border-[#E0E3E7] dark:border-[#3C4043] text-gray-900 dark:text-white text-sm font-medium rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-green-600/50 focus:border-green-600 transition-all placeholder-gray-400 group-hover:border-gray-400 dark:group-hover:border-gray-500" 
                  id="phone" 
                  {...form.register("mobileNo")}
                  type="tel" 
                  placeholder="Phone Number"
                />
                 {form.formState.errors.mobileNo && (
                    <p className="text-red-500 text-xs mt-1 ml-1">{form.formState.errors.mobileNo.message}</p>
                 )}
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-gray-400">
                  <Edit className="w-5 h-5" />
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-1.5 md:col-span-3"> 
               <label className="text-sm font-medium text-gray-600 dark:text-gray-300 ml-1" htmlFor="email">Email Address</label>
               <div className="relative group">
                 <input 
                   className="w-full bg-[#F8F9FA] dark:bg-[#202124] border border-[#E0E3E7] dark:border-[#3C4043] text-gray-500 dark:text-gray-400 text-sm font-medium rounded-xl px-4 py-3 focus:outline-none cursor-not-allowed opacity-70" 
                   id="email" 
                   {...form.register("email")}
                   type="email" 
                   readOnly
                   disabled
                 />
                 <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-gray-400">
                    {/* Lock icon could go here */}
                 </div>
               </div>
               <p className="text-xs text-gray-500 ml-1">Email cannot be changed.</p>
            </div>


            <div className="md:col-span-3 flex justify-end pt-2">
              <button 
                type="submit" 
                disabled={isSaving}
                className="bg-green-600 hover:bg-green-700 text-white font-medium py-2.5 px-6 rounded-full transition-colors shadow-sm flex items-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isSaving ? (
                     <Loader2 className="w-[18px] h-[18px] animate-spin" />
                ) : (
                    <Save className="w-[18px] h-[18px]" />
                )}
                {isSaving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </section>

        <section className="mb-8">
          <div className="flex gap-4 border-b border-[#E0E3E7] dark:border-[#3C4043] pb-1">
            <button className="px-6 py-2.5 rounded-full bg-green-600 text-white font-medium text-sm flex items-center gap-2 shadow-sm hover:shadow-md transition-all">
              <Heart className="w-[18px] h-[18px] fill-current" />
              My Stickers
            </button>
            <button className="px-6 py-2.5 rounded-full bg-white dark:bg-[#303134] border border-[#E0E3E7] dark:border-[#3C4043] text-gray-600 dark:text-gray-300 font-medium text-sm flex items-center gap-2 hover:bg-gray-50 dark:hover:bg-gray-700 transition-all">
              <Trophy className="w-[18px] h-[18px]" />
              Top Donors
            </button>
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="bg-white dark:bg-[#303134] rounded-3xl overflow-hidden shadow-md hover:shadow-lg transition-shadow duration-300 border border-[#E0E3E7] dark:border-[#3C4043] flex flex-col">
            <div className="relative bg-gradient-to-r from-slate-900 to-slate-800 h-48 p-6 flex flex-col justify-center items-center text-center">
              <div className="absolute inset-0 bg-black/20"></div>
              <div className="relative z-10">
                <h3 className="text-white font-display text-xl font-medium mb-1">Happy Birthday {fullName}</h3>
                <p className="text-white/80 font-display text-4xl font-bold">#50</p>
                <div className="absolute top-4 right-4 bg-white/10 backdrop-blur-md rounded-lg px-2 py-1">
                 <div className="w-8 h-8 rounded-full border-2 border-white overflow-hidden relative">
                    <Image 
                        src="/placeholder-user.jpg" 
                        alt="User Avatar" 
                        fill
                        className="object-cover"
                        onError={(e) => {
                            // Fallback if image fails
                            const target = e.target as HTMLImageElement;
                            target.style.display = 'none';
                        }}
                    />
                    {/* Fallback icon if no image */}
                    <div className="w-full h-full bg-gray-300 flex items-center justify-center absolute top-0 left-0 -z-10">
                         <User className="w-5 h-5 text-gray-500" />
                    </div>
                 </div>
                </div>
              </div>
            </div>
            <div className="p-6 flex flex-col flex-grow justify-between">
              <div>
                <h4 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">Birthday Celebration</h4>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-6 flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  2024-03-15
                </p>
              </div>
              <button className="w-full bg-gray-900 dark:bg-white text-white dark:text-gray-900 py-3 px-4 rounded-full font-medium text-sm flex justify-center items-center gap-2 hover:opacity-90 transition-opacity">
                <Download className="w-[18px] h-[18px]" />
                Download PDF Card
              </button>
            </div>
          </div>
          <div className="bg-white dark:bg-[#303134] rounded-3xl overflow-hidden shadow-md hover:shadow-lg transition-shadow duration-300 border border-[#E0E3E7] dark:border-[#3C4043] flex flex-col">
            <div className="relative bg-gradient-to-r from-slate-900 to-slate-800 h-48 p-6 flex flex-col justify-center items-center text-center">
              <div className="absolute inset-0 bg-black/20"></div>
              <div className="relative z-10">
                <h3 className="text-white font-display text-xl font-medium mb-1">Happy Birthday {fullName}</h3>
                <p className="text-white/80 font-display text-4xl font-bold">#20</p>
              </div>
            </div>
            <div className="p-6 flex flex-col flex-grow justify-between">
              <div>
                <h4 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">Feed the Needy</h4>
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-6 flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  2024-02-10
                </p>
              </div>
              <button className="w-full bg-gray-900 dark:bg-white text-white dark:text-gray-900 py-3 px-4 rounded-full font-medium text-sm flex justify-center items-center gap-2 hover:opacity-90 transition-opacity">
                <Download className="w-[18px] h-[18px]" />
                Download PDF Card
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
