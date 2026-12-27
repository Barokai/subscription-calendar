import LoadingScreen from "@/components/LoadingScreen";

// The login page reads the address, so its HTML only contains this. It is always dark.
export default function Loading() {
  return (
    <div className="dark min-h-screen bg-gray-950">
      <LoadingScreen content="page" />
    </div>
  );
}
