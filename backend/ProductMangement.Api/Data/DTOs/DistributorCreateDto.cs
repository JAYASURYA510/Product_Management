using System.ComponentModel.DataAnnotations;

namespace ProductMangement.Api.Data.DTOs
{
    public class DistributorCreateDto
    {
        [Required]
        [MaxLength(150)]
        public string DistributorName { get; set; } = string.Empty;

        [Required]
        [MaxLength(15)]
        public string MobileNumber { get; set; } = string.Empty;

        [EmailAddress]
        [MaxLength(150)]
        public string? Email { get; set; }

        [MaxLength(500)]
        public string? Address { get; set; }

        [MaxLength(100)]
        public string? City { get; set; }

        [MaxLength(100)]
        public string? State { get; set; }

        [MaxLength(10)]
        public string? Pincode { get; set; }

        [Required]
        public string DistributorType { get; set; } = string.Empty;

        public int CreatedBy { get; set; }
    }

    public class DistributorUpdateDto
    {
        [Required]
        [MaxLength(150)]
        public string DistributorName { get; set; } = string.Empty;

        [Required]
        [MaxLength(15)]
        public string MobileNumber { get; set; } = string.Empty;

        [EmailAddress]
        [MaxLength(150)]
        public string? Email { get; set; }

        [MaxLength(500)]
        public string? Address { get; set; }

        [MaxLength(100)]
        public string? City { get; set; }

        [MaxLength(100)]
        public string? State { get; set; }

        [MaxLength(10)]
        public string? Pincode { get; set; }

        [Required]
        public string DistributorType { get; set; } = string.Empty;

        public bool IsActive { get; set; }

        public int UpdatedBy { get; set; }
    }

    public class DistributorResponseDto
    {
        public Guid DistributorId { get; set; }
        public string DistributorName { get; set; } = string.Empty;
        public string MobileNumber { get; set; } = string.Empty;
        public string? Email { get; set; }
        public string? Address { get; set; }
        public string? City { get; set; }
        public string? State { get; set; }
        public string? Pincode { get; set; }
        public string DistributorType { get; set; } = string.Empty;
        public bool IsActive { get; set; }
        public DateTime? CreatedDate { get; set; }
        public DateTime? UpdateDate { get; set; }
    }

    public class DistributorListDto
    {
        public Guid DistributorId { get; set; }
        public string DistributorName { get; set; } = string.Empty;
        public string MobileNumber { get; set; } = string.Empty;
        public string? Email { get; set; }
        public string? City { get; set; }
        public string? State { get; set; }
        public string DistributorType { get; set; } = string.Empty;
        public bool IsActive { get; set; }
    }
}
