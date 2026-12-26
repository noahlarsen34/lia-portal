import { DashboardSidebar } from "@/components/dashboard-sidebar";
import { requireStaff } from '@/utils/role-guards';
import { DashboardView } from "./dashboard-view";

export default async function DashboardPage() {
  const { supabase, user, profile} = await requireStaff();

  const displayName = profile.full_name ?? user.email ?? "Admin";
  const isAdmin = profile.role === "admin";

  const { count: totalSchools } = await supabase
    .from("schools")
    .select("*", { count: "exact", head: true });

  const { count: activeSchools } = await supabase
    .from("schools")
    .select("*", {count: "exact", head: true})
    .eq("status", "active");

  const { count: inactiveSchools } = await supabase
    .from("schools")
    .select("*", {count: "exact", head: true})
    .eq("status", "inactive");
  
  const {
    data: totalCurrentStudents,
    error: currentStudentsError,
  } = await supabase.rpc("get_current_student_count");

  if (currentStudentsError) {
    console.error("Could not load current student count", {
      message: currentStudentsError.message,
    });
  }

  const { data: assignedSchools } =
    profile.role === "rpm"
      ? await supabase
          .from("schools")
          .select("id")
          .eq("assigned_rpm_id", profile.id)
      : { data: null };

  const assignedSchoolIds = (assignedSchools ?? []).map(
    (school) => school.id,
  );

  let totalActiveClasses = 0;

  if (isAdmin || assignedSchoolIds.length > 0) {
    let classCountQuery = supabase
      .from("lia_classes")
      .select("id", { count: "exact", head: true })
      .eq("status", "active");

    if (!isAdmin) {
      classCountQuery = classCountQuery.in(
        "school_id",
        assignedSchoolIds,
      );
    }

    const {
      count: scopedClassCount,
      error: classCountError,
    } = await classCountQuery;

    if (classCountError) {
      console.error("Could not load dashboard class count", {
        userId: profile.id,
        role: profile.role,
        message: classCountError.message,
      });
    }

    totalActiveClasses = scopedClassCount ?? 0;
  }

  const { data: allSchoolStateRows } = await supabase
    .from("schools")
    .select("state")
    .eq("status", "active");

  const dashboardStats = [
    {
      label: "Total Schools",
      value: totalSchools ?? 0,
      detail: "All time",
      href: null,
    },
    {
      label: "Active Schools",
      value: activeSchools ?? 0,
      detail: "Currently Active",
      href: null,
    },
    {
      label: "Inactive Schools",
      value: inactiveSchools ?? 0,
      detail: "Needs review",
      href: null,
    },
    {
      label: "Current Students",
      value: Number(totalCurrentStudents ?? 0).toLocaleString("en-US"),
      detail: "Active enrollment",
      href: null,
    },
    {
      label: "Total Classes",
      value: totalActiveClasses.toLocaleString("en-US"),
      detail: "Currently active",
      href: "/classes",
    },
  ];

  const { data: schoolRows } = await supabase
    .from("schools")
    .select(`
      id,
      name,
      state,
      region,
      district_id,
      assigned_rpm_id,
      status,
      mou_status,
      updated_at
    `)
    .order("updated_at", { ascending: false })
    .limit(10);

  const { data: districtRows } = await supabase
    .from("districts")
    .select("id, name");

  const { data: profileRows } = await supabase
    .from("profiles")
    .select("id, full_name");

  const districtsById = new Map(
    districtRows?.map((district) => [district.id, district.name]) ?? [],
  );

  const profilesById = new Map(
    profileRows?.map((profile) => [profile.id, profile.full_name]) ?? [],
  );

  const { data: allSchoolRpmRows } = await supabase
    .from("schools")
    .select("assigned_rpm_id");

  const rpmCounts = new Map<string, number>();

  allSchoolRpmRows?.forEach((school) => {
    const rpmName = school.assigned_rpm_id
      ? profilesById.get(school.assigned_rpm_id) ?? "Unknown RPM"
      : "Unassigned";

      rpmCounts.set(rpmName, (rpmCounts.get(rpmName) ?? 0) + 1);
  });

  const schoolsByRpm = Array.from(rpmCounts.entries())
    .map(([name, count]) => ({
      name,
      count,
    }))
    .sort((a,b) => b.count - a.count);

  
  const dashboardSchools =
    schoolRows?.map((school) => ({
      id: school.id,
      name: school.name,
      state: school.state,
      region: school.region ?? "N/A",
      district: school.district_id
        ? districtsById.get(school.district_id) ?? "N/A"
        : "N/A",
      rpm: school.assigned_rpm_id
        ? profilesById.get(school.assigned_rpm_id) ?? "Unassigned"
        : "Unassigned",
      status: school.status,
      mou: school.mou_status,
      updated: new Date(school.updated_at).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
    })) ?? [];

  const { data: activityRows } = await supabase
    .from("activities")
    .select(`
      id,
      interaction_type,
      notes,
      activity_date,
      schools(
        name,
        assigned_rpm_id
      )
    `)
    .order("activity_date", {ascending: false})
    .limit(4);
  
  const recentActivities =
    activityRows?.map((activity) => {
      const school = Array.isArray(activity.schools)
        ? activity.schools[0]
        : activity.schools;

      const rpmName = school?.assigned_rpm_id
        ? profilesById.get(school.assigned_rpm_id) ?? "Unkown RPM"
        : "Unassigned";

      return {
        id: activity.id,
        title: activity.notes,
        school: school?.name ?? "Unknown school",
        rpm: rpmName,
        type: activity.interaction_type,
        date: new Date(activity.activity_date).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        }),
      };
    }) ?? [];
  
  const stateCounts = new Map<string, number>();

  allSchoolStateRows?.forEach((school) => {
    const stateName = school.state || "Unknown";
    stateCounts.set(stateName, (stateCounts.get(stateName) ?? 0) + 1);
  });

  const schoolsByState = Array.from(stateCounts.entries())
    .map(([name,count]) => ({
      name,
      count,
    }))
    .sort((a,b) => b.count - a.count);


  return (
    <DashboardView
      sidebar={<DashboardSidebar />}
      displayName={displayName}
      isAdmin={isAdmin}
      dashboardStats={dashboardStats}
      schoolsByState={schoolsByState}
      schoolsByRpm={schoolsByRpm}
      recentActivities={recentActivities}
      dashboardSchools={dashboardSchools}
    />
  );
}
