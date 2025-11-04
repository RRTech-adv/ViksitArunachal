import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import Navbar from "@/components/Navbar";
import DistrictSelector from "@/components/DistrictSelector";
import DocumentUpload from "@/components/DocumentUpload";
import SectorCard from "@/components/SectorCard";
import SectorDataView from "@/components/SectorDataView";
import ChartsSection from "@/components/ChartsSection";
import ChatInterface from "@/components/ChatInterface";
import { GraduationCap, Heart, Sprout, Home, Lightbulb, Factory, Wifi, Users, Loader2, History as HistoryIcon, Upload as UploadIcon, MapPin } from "lucide-react";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";

const sectorIcons: any = {
  "Health": <Heart className="h-5 w-5 text-primary" />,
  "Education": <GraduationCap className="h-5 w-5 text-primary" />,
  "Agriculture": <Sprout className="h-5 w-5 text-primary" />,
  "Infrastructure": <Factory className="h-5 w-5 text-primary" />,
  "Social Welfare": <Users className="h-5 w-5 text-primary" />,
  "Technology": <Wifi className="h-5 w-5 text-primary" />,
  "Housing": <Home className="h-5 w-5 text-primary" />,
  "Energy": <Lightbulb className="h-5 w-5 text-primary" />
};

const Dashboard = () => {
  const [selectedDistrict, setSelectedDistrict] = useState("");
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [districts, setDistricts] = useState<string[]>([]);
  const [districtData, setDistrictData] = useState<any>(null);
  const [analytics, setAnalytics] = useState<Record<string, number>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const { toast } = useToast();

  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [historyItems, setHistoryItems] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("overview");
  const [docOpen, setDocOpen] = useState(false);
  const [docContent, setDocContent] = useState<{file_name:string; upload_date:string; uploaded_by:string; raw_text:string} | null>(null);

  const openDoc = async (documentId: number) => {
    try {
      const data = await api.getDocument(documentId);
      setDocContent({ file_name: data.file_name, upload_date: data.upload_date, uploaded_by: data.uploaded_by, raw_text: data.raw_text });
      setDocOpen(true);
    } catch (e) {
      setDocContent(null);
    }
  };

  // Fetch districts on mount
  useEffect(() => {
    const fetchDistricts = async () => {
      try {
        setIsLoading(true);
        const districtList = await api.getDistricts();
        setDistricts(districtList || []);
        if (districtList && districtList.length > 0 && !selectedDistrict) {
          setSelectedDistrict(districtList[0]);
        } else if (!districtList || districtList.length === 0) {
          // Even if no districts, allow the UI to render
          console.log("No districts found in database");
        }
      } catch (error) {
        console.error("Error fetching districts:", error);
        setDistricts([]);
        toast({
          title: "Connection Error",
          description: "Unable to connect to backend API. Please ensure the backend is running on http://localhost:8000",
          variant: "destructive"
        });
      } finally {
        setIsLoading(false);
      }
    };
    fetchDistricts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch district data when district changes
  useEffect(() => {
    if (!selectedDistrict) return;

    const fetchDistrictData = async () => {
      setIsLoadingData(true);
      try {
        const [data, analyticsData] = await Promise.all([
          api.getDistrictData(selectedDistrict),
          api.getDistrictAnalytics(selectedDistrict).catch(() => ({}))
        ]);
        
        // Transform data to match the expected format
        const transformedData = {
          district: data.district || selectedDistrict,
          sectors: {} as any
        };

        // Transform sectors data - now includes all information from subcategories
        Object.entries(data.sectors || {}).forEach(([sectorName, subCategories]: [string, any]) => {
          const schemes: any[] = [];
          Object.entries(subCategories || {}).forEach(([subCatName, subCatData]: [string, any]) => {
            // Handle both old format (action_points directly) and new format (information object)
            let actionPoints = [];
            let additionalDetails: any = {};
            
            // Debug: log the raw subCatData structure
            console.log(`Dashboard: Processing ${sectorName}/${subCatName}:`, subCatData);
            
            if (subCatData?.information) {
              // New format
              actionPoints = subCatData.information.action_points || [];
              additionalDetails = subCatData.information.additional_details || {};
              console.log(`Dashboard: New format - found ${actionPoints.length} action points and ${Object.keys(additionalDetails).length} additional details`);
            } else if (subCatData?.action_points) {
              // Old format
              actionPoints = subCatData.action_points || [];
              additionalDetails = subCatData.additional_details || {};
              console.log(`Dashboard: Old format - found ${actionPoints.length} action points`);
            } else {
              // Fallback: check if subCatData itself is an array or has direct properties
              if (Array.isArray(subCatData)) {
                actionPoints = subCatData;
              }
            }
            
            // Add action points as schemes
            actionPoints.forEach((ap: any) => {
              // Calculate target and achievement from percentage if needed
              const percentage = ap.achievement_percentage || 0;
              const estimatedTarget = 100; // Default target
              const estimatedAchievement = Math.round(estimatedTarget * (percentage / 100));
              
              schemes.push({
                name: ap.action_name || subCatName,
                sub_category: subCatName,
                current_status: ap.current_status,
                achievement_percentage: percentage,
                data_source: ap.data_source,
                remarks: ap.remarks,
                // Fields required by SectorCard
                percentage: percentage,
                target: estimatedTarget,
                achievement: estimatedAchievement,
                // Include all additional details - ensure it's always an object
                additional_details: additionalDetails && typeof additionalDetails === 'object' ? additionalDetails : {}
              });
            });
            
            // Debug: log if we have additional details
            if (Object.keys(additionalDetails).length > 0) {
              console.log(`Dashboard: Found additional details for ${sectorName}/${subCatName}:`, additionalDetails);
            }
            
            // If no action points but there's additional details, create a scheme entry for the subcategory
            if (actionPoints.length === 0 && Object.keys(additionalDetails).length > 0) {
              schemes.push({
                name: subCatName,
                sub_category: subCatName,
                // Include all additional details as the main information
                additional_details: additionalDetails,
                // Show as information entry (not an action point)
                is_info_only: true
              });
            }
          });
          if (schemes.length > 0) {
            transformedData.sectors[sectorName] = schemes;
          }
        });

        setDistrictData(transformedData);
        setAnalytics(analyticsData);
      } catch (error) {
        toast({
          title: "Error",
          description: `Failed to load data for ${selectedDistrict}. ${error instanceof Error ? error.message : ''}`,
          variant: "destructive"
        });
        console.error("Error fetching district data:", error);
        setDistrictData({ district: selectedDistrict, sectors: {} });
      } finally {
        setIsLoadingData(false);
      }
    };

    fetchDistrictData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDistrict]);

  const openHistory = async () => {
    try {
      setLoadingHistory(true);
      const items = await api.getDistrictHistory(selectedDistrict);
      setHistoryItems(items || []);
    } catch (e) {
      setHistoryItems([]);
    } finally {
      setLoadingHistory(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
          <p className="text-muted-foreground">Loading districts...</p>
        </div>
      </div>
    );
  }

  // Show empty state but still render the UI so users can upload
  if (districts.length === 0) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar onChatClick={() => setIsChatOpen(true)} />
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center py-12 mb-8">
            <h2 className="text-3xl font-bold text-foreground mb-2">
              Welcome to Development Dashboard
            </h2>
            <p className="text-lg text-muted-foreground mb-4">
              No districts found in the database
            </p>
            <p className="text-sm text-muted-foreground mb-8">
              Upload a document to get started and create your first district entry.
            </p>
          </div>
          
          {/* Show upload component even without districts */}
          <div className="max-w-2xl mx-auto">
            <DocumentUpload district={selectedDistrict || "New District"} />
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar onChatClick={() => setIsChatOpen(true)} showViewControls onSelectView={(v) => setActiveTab(v)} activeView={activeTab as any} />
      
      <main className="w-full px-4 sm:px-6 lg:px-8 py-8">
        {/* District Selector and Upload Section - only for Overview view */}
        {activeTab === "overview" && (
          <div className="grid grid-cols-1 lg:grid-cols-1 gap-6 mb-8">
            <div>
              {/* Hide the large selector card when districts are available; rely on floating picker */}
              {districts.length === 0 ? (
                <div className="bg-card rounded-lg shadow-card p-6 border border-border">
                  <p className="text-muted-foreground">Loading districts...</p>
                </div>
              ) : (
                <div className="bg-card rounded-lg shadow-card p-6 border border-border">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-5 w-5 text-primary" />
                      <h2 className="text-lg font-semibold text-foreground">Current District</h2>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => setIsPickerOpen(true)} className="gap-2"><MapPin className="h-4 w-4" /> Change</Button>
                  </div>
                  <div className="mt-3 text-foreground text-xl font-semibold">{selectedDistrict || "—"}</div>
                  <div className="text-xs text-muted-foreground mt-1">Use the Change button or the floating picker to switch.</div>
                </div>
              )}
            </div>
            <div>
              {/* Only show the full upload card when there's no data yet for the district */}
              {!(districtData && Object.keys(districtData.sectors || {}).length > 0) && (
                <DocumentUpload district={selectedDistrict || districts[0] || "New District"} />
              )}
            </div>
          </div>
        )}

        {/* Analytics Summary Header - only for Overview view */}
        {activeTab === "overview" && selectedDistrict && (
          <div className="mb-8 flex items-center justify-between">
            <div>
              <h2 className="text-3xl font-bold text-foreground mb-2">
                {selectedDistrict} District Overview
              </h2>
              <p className="text-muted-foreground">
                Comprehensive development monitoring across all sectors
              </p>
            </div>
            <div className="flex items-center gap-2">
              {/* Upload button always visible here; opens dialog */}
              <Dialog open={isUploadOpen} onOpenChange={setIsUploadOpen}>
                <DialogTrigger asChild>
                  <Button variant="accent" className="gap-2"><UploadIcon className="h-4 w-4" /> Upload</Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl">
                  <DialogHeader>
                    <DialogTitle>Upload Document - {selectedDistrict}</DialogTitle>
                  </DialogHeader>
                  <DocumentUpload district={selectedDistrict} />
                </DialogContent>
              </Dialog>

              <Dialog open={isHistoryOpen} onOpenChange={(v) => { setIsHistoryOpen(v); if (v) openHistory(); }}>
                <DialogTrigger asChild>
                  <Button variant="accent" className="gap-2"><HistoryIcon className="h-4 w-4" /> History</Button>
                </DialogTrigger>
                <DialogContent className="max-w-3xl">
                  <DialogHeader>
                    <DialogTitle>{selectedDistrict} - Version History</DialogTitle>
                  </DialogHeader>
                  {loadingHistory ? (
                    <div className="py-8 text-center text-muted-foreground">Loading…</div>
                  ) : historyItems.length === 0 ? (
                    <div className="py-8 text-center text-muted-foreground">No history found.</div>
                  ) : (
                    <div className="max-h-[60vh] overflow-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Date</TableHead>
                            <TableHead>Sector</TableHead>
                            <TableHead>Sub-Category</TableHead>
                            <TableHead>File</TableHead>
                            <TableHead>Latest</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {historyItems.map((h, idx) => (
                            <TableRow key={idx}>
                              <TableCell>{h.version_date}</TableCell>
                              <TableCell>{h.sector_name}</TableCell>
                              <TableCell>{h.sub_category}</TableCell>
                              <TableCell title={h.file_name} className="text-primary underline cursor-pointer" onClick={() => openDoc(h.document_id)}>{h.file_name}</TableCell>
                              <TableCell>{h.is_latest ? "Yes" : "No"}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </DialogContent>
              </Dialog>
            </div>
          </div>
        )}

        {isLoadingData ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary mr-3" />
            <p className="text-muted-foreground">Loading district data...</p>
          </div>
        ) : (
          <>
            {districtData && Object.keys(districtData.sectors || {}).length > 0 ? (
              <>
                {activeTab === "overview" && (
                  <>
                    <div className="mb-8">
                      <SectorDataView data={districtData.sectors || {}} />
                    </div>
                  </>
                )}

                {activeTab === "chat" && (
                  <div className="bg-card border border-border rounded-lg p-0 shadow-card min-h-[85vh]">
                    <ChatInterface isOpen={true} onClose={() => {}} district={selectedDistrict} embed />
                  </div>
                )}

                {activeTab === "history" && (
                  <div className="bg-card border border-border rounded-lg p-4 shadow-card min-h-[85vh]">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-lg font-semibold">Version History</h3>
                      <Button variant="outline" size="sm" onClick={() => openHistory()}>Refresh</Button>
                    </div>
                    {loadingHistory ? (
                      <div className="py-8 text-center text-muted-foreground">Loading…</div>
                    ) : historyItems.length === 0 ? (
                      <div className="py-8 text-center text-muted-foreground">No history found.</div>
                    ) : (
                      <div className="max-h-[74vh] overflow-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Date</TableHead>
                              <TableHead>Sector</TableHead>
                              <TableHead>Sub-Category</TableHead>
                              <TableHead>File</TableHead>
                              <TableHead>Latest</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {historyItems.map((h, idx) => (
                              <TableRow key={idx}>
                                <TableCell>{h.version_date}</TableCell>
                                <TableCell>{h.sector_name}</TableCell>
                                <TableCell>{h.sub_category}</TableCell>
                                <TableCell title={h.file_name} className="text-primary underline cursor-pointer" onClick={() => openDoc(h.document_id)}>{h.file_name}</TableCell>
                                <TableCell>{h.is_latest ? "Yes" : "No"}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div className="text-center py-12">
                <p className="text-lg text-muted-foreground mb-2">No data available for {selectedDistrict}</p>
                <p className="text-sm text-muted-foreground">Upload documents to see analytics and sector information.</p>
              </div>
            )}
          </>
        )}
      </main>


      {/* District Picker Dialog */}
      <Dialog open={isPickerOpen} onOpenChange={setIsPickerOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Select District</DialogTitle>
          </DialogHeader>
          <Command>
            <CommandInput placeholder="Search district..." />
            <CommandList>
              <CommandEmpty>No results found.</CommandEmpty>
              <CommandGroup heading="Districts">
                {districts.map((d) => (
                  <CommandItem key={d} value={d} onSelect={(val) => { setSelectedDistrict(val); setIsPickerOpen(false); }}>
                    <MapPin className="h-4 w-4 mr-2 text-primary" /> {d}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </DialogContent>
      </Dialog>

      {/* Chat Interface - Only show if district is selected */}
      {selectedDistrict && (
        <ChatInterface
          key={selectedDistrict}
          isOpen={isChatOpen}
          onClose={() => setIsChatOpen(false)}
          district={selectedDistrict}
        />
      )}

      {/* Document viewer dialog */}
      <Dialog open={docOpen} onOpenChange={setDocOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{docContent?.file_name || "Document"} <span className="text-xs text-muted-foreground">{docContent?.upload_date}</span></DialogTitle>
          </DialogHeader>
          <div className="max-h-[70vh] overflow-auto bg-muted/30 p-4 rounded">
            <pre className="whitespace-pre-wrap text-sm leading-relaxed">{docContent?.raw_text || "No content available."}</pre>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Dashboard;

