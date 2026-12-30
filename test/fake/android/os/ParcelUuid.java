package android.os;

public class ParcelUuid{final java.util.UUID u;public ParcelUuid(java.util.UUID u){this.u=u;}public boolean equals(Object o){return o instanceof ParcelUuid&&((ParcelUuid)o).u.equals(u);}public int hashCode(){return u.hashCode();}}
