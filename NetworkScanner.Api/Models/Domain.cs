namespace NetworkScanner.Api.Models;

public enum DeviceType { L1Switch, L2Switch, L3Switch, Backbone, Router, Firewall, AccessPoint, LoadBalancer, Camera }
public enum SimulationSource { Snmp, Ssh }
public enum InterfaceRole { Uplink, Downlink, Access }
public enum FaultProfile { None, Low, Medium, High }

public record NetworkDevice(
    Guid Id, string Vendor, string Model, DeviceType Type, string IpAddress, string MacAddress, string SerialNumber,
    string FirmwareVersion, DateTimeOffset DiscoveredAt, string ScanEnvironment, string SourceCidr, SimulationSource DiscoverySource,
    string CredentialUsername, string SiteCode, string Building, string Floor, string Rack, string VrfName,
    bool SnmpReachable, bool SshReachable, bool LldpEnabled, bool PartialData, string[] Issues);

public record DeviceInterface(Guid Id, Guid DeviceId, string Name, bool AdminUp, bool OperUp, int SpeedMbps, InterfaceRole Role, bool IsTrunk, int NativeVlan, string AllowedVlans, int AccessVlan, string Description);
public record DeviceLink(Guid Id, Guid SourceDeviceId, Guid SourceInterfaceId, Guid TargetDeviceId, Guid TargetInterfaceId, string DiscoveryProtocol);
public record LldpNeighbor(Guid Id, Guid LocalDeviceId, Guid LocalInterfaceId, Guid RemoteDeviceId, Guid RemoteInterfaceId, string Capability);
public record StpInstance(Guid Id, int VlanId, Guid RootBridgeDeviceId, int Priority, string Protocol);
public record StpPortState(Guid Id, int VlanId, Guid DeviceId, Guid InterfaceId, string Role, string State);
public record LacpPortChannel(Guid Id, Guid DeviceId, string Name, string Mode, bool Up);
public record LacpMember(Guid Id, Guid PortChannelId, Guid InterfaceId, bool Collecting, bool Distributing);
public record FdbEntry(Guid Id, int VlanId, string MacAddress, Guid DeviceId, Guid InterfaceId, string EntryType);
public record ArpEntry(Guid Id, Guid DeviceId, string VrfName, string IpAddress, string MacAddress, Guid? InterfaceId);
public record RouteEntry(Guid Id, Guid DeviceId, string VrfName, string Prefix, string NextHop, string OutInterface, int Metric, string Protocol);
public record TopologyNode(Guid DeviceId, string Name, DeviceType Type, string IpAddress, List<TopologyNode> Children);
public record CoverageSummary(int DeviceCount, int SnmpReachable, int SshReachable, int LldpEnabled, int PartialDataCount);
public record ScanSnapshot(
    Guid Id,
    DateTimeOffset CreatedAt,
    string Environment,
    string TargetCidr,
    int DeviceCount,
    int InterfaceCount,
    int LinkCount);
public record ScanDiffEvent(
    Guid Id,
    Guid SnapshotId,
    string EntityType,
    string EntityId,
    string ChangeType,
    DateTimeOffset CreatedAt,
    string Details);
public enum AlarmSeverity { Info, Warning, Critical }
public enum AlarmStatus { Open, Acknowledged, Resolved }
public record AlarmEvent(
    Guid Id,
    Guid SnapshotId,
    string Fingerprint,
    AlarmSeverity Severity,
    AlarmStatus Status,
    string EntityType,
    string EntityId,
    string Message,
    DateTimeOffset OpenedAt,
    string? AcknowledgedBy,
    string? ResolvedBy,
    string? Note,
    DateTimeOffset? AcknowledgedAt,
    DateTimeOffset? ResolvedAt);
public record SecretRotationRecord(
    Guid Id,
    string Key,
    DateTimeOffset RotatedAt,
    DateTimeOffset RecordedAt);
public enum ScanJobStatus { Queued, Running, Completed, Failed }
public record ScanJob(Guid Id, string Environment, string TargetCidr, int Seed, int DeviceCount, string CredentialUsername, FaultProfile FaultProfile, ScanJobStatus Status, DateTimeOffset CreatedAt, DateTimeOffset? StartedAt, DateTimeOffset? CompletedAt, string? Error);
