package com.ecommerce.identity.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.experimental.FieldDefaults;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class UserCreationRequest {

    @NotBlank(message = "USERNAME_INVALID")
    @Size(min = 4, max = 50, message = "USERNAME_INVALID")
    String username;

    @NotBlank(message = "PASSWORD_INVALID")
    @Size(min = 6, max = 100, message = "PASSWORD_INVALID")
    String password;

    @NotBlank(message = "EMAIL_INVALID")
    @Email(message = "EMAIL_INVALID")
    String email;

    @Size(max = 255, message = "FULL_NAME_INVALID")
    String fullName;

    @Pattern(regexp = "^[0-9+\\-\\s]{8,20}$", message = "PHONE_INVALID")
    String phone;

    @Size(max = 255, message = "ADDRESS_INVALID")
    String address;

    @Size(max = 500, message = "AVATAR_URL_INVALID")
    String avatarUrl;
}